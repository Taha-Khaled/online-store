// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { login } from '@/lib/api/auth'
import { loginAction, logoutAction, registerAction } from '@/lib/auth/actions'
import { readUser, SESSION_COOKIES, writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse, customerUser } from '../../fixtures/auth'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'
import { apiError, callCount } from '../../msw/handlers'
import { server } from '../../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
// Pass-through, so one test can make `login` fail with a non-API error.
vi.mock('@/lib/api/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/auth')>()
  return { ...actual, login: vi.fn(actual.login) }
})

const API = 'http://api.test'
const credentials = { email: 'customer@store.local', password: 'secret123' }
const newCustomer = { fullName: 'New Person', email: 'new@example.com', phone: '+20100', password: 'abc12345' }

/** `redirect()` throws an error whose digest names the target URL. */
async function redirectTarget(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
  } catch (error) {
    const digest = (error as { digest?: string }).digest ?? ''
    if (digest.startsWith('NEXT_REDIRECT')) return digest.split(';')[2]
    throw error
  }
  throw new Error('expected a redirect')
}

beforeEach(() => {
  jar = createCookieJar()
})

describe('loginAction', () => {
  it('stores the session in httpOnly cookies and goes home', async () => {
    await expect(redirectTarget(loginAction(credentials))).resolves.toBe('/')
    expect(jar.get(SESSION_COOKIES.accessToken)?.value).toBeTruthy()
    expect(jar.get(SESSION_COOKIES.refreshToken)?.value).toBe('refresh-2')
    expect(jar.options(SESSION_COOKIES.refreshToken)).toMatchObject({ httpOnly: true })
    expect(readUser(jar)).toEqual(customerUser)
  })

  it('follows a safe returnUrl', async () => {
    await expect(redirectTarget(loginAction({ ...credentials, returnUrl: '/account' }))).resolves.toBe('/account')
  })

  it.each(['https://evil.com', '//evil.com', 42])('ignores the unsafe returnUrl %j (AC10)', async (returnUrl) => {
    await expect(redirectTarget(loginAction({ ...credentials, returnUrl }))).resolves.toBe('/')
  })

  it('sends an admin to /admin by default', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => HttpResponse.json(authResponse(adminUser))))
    await expect(redirectTarget(loginAction(credentials))).resolves.toBe('/admin')
  })

  it('shows one generic message for wrong credentials and stores nothing (AC8)', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => apiError(401, 'invalidCredentials', 'Invalid email or password.')))
    await expect(loginAction(credentials)).resolves.toEqual({ ok: false, formError: 'Email or password is incorrect.' })
    expect(jar.getAll()).toEqual([])
  })

  it('validates the input again on the server without calling the API', async () => {
    await expect(loginAction({ email: ' ', password: '' })).resolves.toEqual({
      ok: false,
      fieldErrors: { email: 'Email is required.', password: 'Password is required.' },
    })
    await expect(loginAction(null)).resolves.toMatchObject({ ok: false })
    expect(callCount('POST /api/auth/login')).toBe(0)
  })

  it('maps API field errors onto the form fields', async () => {
    server.use(
      http.post(`${API}/api/auth/login`, () =>
        apiError(400, 'validationFailed', 'One or more fields are invalid.', { password: ['Password is too long.'], other: ['x'] }),
      ),
    )
    await expect(loginAction(credentials)).resolves.toEqual({ ok: false, fieldErrors: { password: 'Password is too long.' } })
  })

  it('falls back to a form message for a validation error on no known field', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => apiError(400, 'validationFailed', 'Bad body.')))
    await expect(loginAction(credentials)).resolves.toEqual({ ok: false, formError: 'Please check the highlighted fields.' })
  })

  it('shows a friendly message when the API is down', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => HttpResponse.error()))
    await expect(loginAction(credentials)).resolves.toEqual({
      ok: false,
      formError: "We can't reach the store right now. Please try again in a moment.",
    })
  })

  it('rethrows errors that are not API errors, so they reach the error page', async () => {
    const failure = new TypeError('boom')
    vi.mocked(login).mockRejectedValueOnce(failure)
    await expect(loginAction(credentials)).rejects.toBe(failure)
    expect(jar.getAll()).toEqual([])
  })
})

describe('registerAction', () => {
  it('registers, logs the customer in and goes home (AC7)', async () => {
    await expect(redirectTarget(registerAction(newCustomer))).resolves.toBe('/')
    expect(readUser(jar)).toEqual(customerUser)
    expect(callCount('POST /api/auth/register')).toBe(1)
  })

  it('puts an existing email on the email field (AC7)', async () => {
    server.use(http.post(`${API}/api/auth/register`, () => apiError(409, 'emailAlreadyExists', 'Email already exists.')))
    await expect(registerAction(newCustomer)).resolves.toEqual({
      ok: false,
      fieldErrors: { email: 'An account with this email already exists.' },
    })
    expect(jar.getAll()).toEqual([])
  })

  it('validates every field on the server', async () => {
    const result = await registerAction({ fullName: 'A', email: 'x', phone: 'abc', password: 'short' })
    expect(result.fieldErrors).toEqual({
      fullName: 'Full name must be at least 2 characters.',
      email: 'Enter a valid email address.',
      phone: 'Use digits only, with an optional leading +.',
      password: 'Password must be at least 8 characters.',
    })
    expect(callCount('POST /api/auth/register')).toBe(0)
  })

  it('shows API field errors on the matching fields', async () => {
    server.use(
      http.post(`${API}/api/auth/register`, () =>
        apiError(400, 'validationFailed', 'One or more fields are invalid.', { phone: ['Phone is invalid.'] }),
      ),
    )
    await expect(registerAction(newCustomer)).resolves.toEqual({ ok: false, fieldErrors: { phone: 'Phone is invalid.' } })
  })
})

describe('logoutAction', () => {
  function loggedIn() {
    writeSession(jar, authResponse(customerUser, { refreshToken: 'rt-logout' }))
  }

  it('revokes the refresh token on the API, clears the cookies and goes home (AC13)', async () => {
    loggedIn()
    const bodies: unknown[] = []
    server.use(
      http.post(`${API}/api/auth/logout`, async ({ request }) => {
        bodies.push(await request.json())
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await expect(redirectTarget(logoutAction())).resolves.toBe('/')
    expect(bodies).toEqual([{ refreshToken: 'rt-logout' }])
    expect(jar.getAll()).toEqual([])
  })

  it('still clears the cookies when the API call fails', async () => {
    loggedIn()
    server.use(http.post(`${API}/api/auth/logout`, () => HttpResponse.error()))
    await expect(redirectTarget(logoutAction())).resolves.toBe('/')
    expect(jar.getAll()).toEqual([])
  })

  it('does not call the API without a refresh token', async () => {
    jar = createCookieJar({ store_user: 'stale' })
    await expect(redirectTarget(logoutAction())).resolves.toBe('/')
    expect(callCount('POST /api/auth/logout')).toBe(0)
    expect(jar.getAll()).toEqual([])
  })
})
