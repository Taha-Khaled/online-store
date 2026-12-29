// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { login } from '@/lib/api/auth'
import { loginAction, logoutAction, registerAction } from '@/lib/auth/actions'
import { readUser, SESSION_COOKIES, writeSession } from '@/lib/auth/cookies'
import { decodeMergeResult, MERGE_COOKIE } from '@/lib/auth/merge-cookie'
import { adminUser, authResponse, customerUser } from '../../fixtures/auth'
import { RIBBED_TOP_WHITE_S, TSHIRT_BLACK_M, TSHIRT_WHITE_L } from '../../fixtures/cart'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'
import { redirectTarget } from '../../helpers/redirect'
import { apiError, callCount } from '../../msw/handlers'
import { server } from '../../msw/server'
import { serverCart } from '../../msw/shopping'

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

  it('shows the wrong-credentials message in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    server.use(http.post(`${API}/api/auth/login`, () => apiError(401, 'invalidCredentials', 'Invalid email or password.')))
    await expect(loginAction(credentials)).resolves.toEqual({ ok: false, formError: ar.errors.invalidCredentials })
  })

  it('validates the input again on the server in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    await expect(loginAction({ email: ' ', password: '' })).resolves.toEqual({
      ok: false,
      fieldErrors: { email: ar.validation.emailRequired, password: ar.validation.passwordRequired },
    })
    expect(callCount('POST /api/auth/login')).toBe(0)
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

  it('validates the registration again on the server in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    await expect(registerAction({ ...newCustomer, password: 'abcdefgh' })).resolves.toEqual({
      ok: false,
      fieldErrors: { password: ar.validation.passwordDigit },
    })
    expect(callCount('POST /api/auth/register')).toBe(0)
  })

  it('puts an existing email on the email field (AC7)', async () => {
    server.use(http.post(`${API}/api/auth/register`, () => apiError(409, 'emailAlreadyExists', 'Email already exists.')))
    await expect(registerAction(newCustomer)).resolves.toEqual({
      ok: false,
      fieldErrors: { email: 'An account with this email already exists.' },
    })
    expect(jar.getAll()).toEqual([])
  })

  it('puts the existing-email message in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    server.use(http.post(`${API}/api/auth/register`, () => apiError(409, 'emailAlreadyExists', 'Email already exists.')))
    await expect(registerAction(newCustomer)).resolves.toEqual({ ok: false, fieldErrors: { email: ar.errors.emailAlreadyExists } })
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

describe('guest cart merge on login and register (006 research R4)', () => {
  const TOP = { variantId: RIBBED_TOP_WHITE_S, slug: 'basic-ribbed-top', quantity: 2 }
  const TEE_BLACK_M = { variantId: TSHIRT_BLACK_M, slug: 'classic-cotton-t-shirt', quantity: 1 }
  const TEE_WHITE_L = { variantId: TSHIRT_WHITE_L, slug: 'classic-cotton-t-shirt', quantity: 1 }

  // Next.js URL-encodes the value it writes; the browser reads it that way.
  const outcome = () => decodeMergeResult(encodeURIComponent(jar.get(MERGE_COOKIE)?.value ?? ''))

  it('merges into the server cart with the new token, writes ok, and still redirects (AC 4)', async () => {
    let authorization: string | null = null
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/api/cart/merge')) authorization = request.headers.get('authorization')
    })
    await expect(redirectTarget(loginAction({ ...credentials, returnUrl: '/checkout', guestCart: [TOP] }))).resolves.toBe(
      '/checkout',
    )
    server.events.removeAllListeners()

    expect(authorization).toBe(`Bearer ${jar.get(SESSION_COOKIES.accessToken)?.value}`)
    expect(serverCart()).toMatchObject([{ variantId: RIBBED_TOP_WHITE_S, quantity: 2 }])
    expect(outcome()).toEqual({ id: expect.any(String), ok: true, adjustments: [], more: 0 })
    expect(jar.options(MERGE_COOKIE)).toMatchObject({ httpOnly: false, sameSite: 'lax', path: '/', maxAge: 60 })
  })

  it('names skipped and reduced entries from the API, never from the browser (US2-3)', async () => {
    const unknownVariant = { variantId: 99_999, slug: 'basic-ribbed-top', quantity: 1 }
    const tooMany = { ...TEE_BLACK_M, quantity: 3 }
    await redirectTarget(loginAction({ ...credentials, guestCart: [TOP, tooMany, TEE_WHITE_L, unknownVariant] }))
    expect(outcome()).toMatchObject({
      ok: true,
      adjustments: [
        { name: 'Classic Cotton T-Shirt', reason: 'quantityReduced', quantity: 1 },
        { name: 'Classic Cotton T-Shirt', reason: 'outOfStock', quantity: 0 },
        { name: null, reason: 'variantNotFound', quantity: 0 },
      ],
    })
    // One product lookup per slug, however many adjustments it has.
    expect(callCount('GET /api/products/:slug')).toBe(2)
  })

  it('leaves a name out when its product cannot be loaded', async () => {
    server.use(http.get(`${API}/api/products/:slug`, () => HttpResponse.error()))
    await redirectTarget(loginAction({ ...credentials, guestCart: [TEE_WHITE_L] }))
    expect(outcome()).toMatchObject({ ok: true, adjustments: [{ name: null, reason: 'outOfStock' }] })
  })

  it('writes ok: false when the merge fails, and the login still succeeds (FR-020)', async () => {
    server.use(http.post(`${API}/api/cart/merge`, () => HttpResponse.error()))
    await expect(redirectTarget(loginAction({ ...credentials, guestCart: [TOP] }))).resolves.toBe('/')
    expect(readUser(jar)).toEqual(customerUser)
    expect(outcome()).toEqual({ id: expect.any(String), ok: false, adjustments: [], more: 0 })
  })

  it('writes ok: false for an API error from the merge too', async () => {
    server.use(http.post(`${API}/api/cart/merge`, () => apiError(500, 'internalError', 'Unexpected error.')))
    await redirectTarget(loginAction({ ...credentials, guestCart: [TOP] }))
    expect(outcome()?.ok).toBe(false)
  })

  it('does not merge for an admin and leaves no cookie (FR-022)', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => HttpResponse.json(authResponse(adminUser))))
    await expect(redirectTarget(loginAction({ ...credentials, guestCart: [TOP] }))).resolves.toBe('/admin')
    expect(callCount('POST /api/cart/merge')).toBe(0)
    expect(jar.has(MERGE_COOKIE)).toBe(false)
  })

  it.each([
    ['no guest cart', undefined],
    ['an empty guest cart', []],
    ['an invalid guest cart', [{ variantId: 'x', slug: 'a', quantity: 9 }]],
    ['more than 30 lines', Array.from({ length: 31 }, (_, i) => ({ variantId: i + 1, slug: 'a', quantity: 1 }))],
  ])('does not merge with %s, and the login is unaffected', async (_, guestCart) => {
    await expect(redirectTarget(loginAction({ ...credentials, guestCart }))).resolves.toBe('/')
    expect(callCount('POST /api/cart/merge')).toBe(0)
    expect(jar.has(MERGE_COOKIE)).toBe(false)
  })

  it('does not merge when the login fails', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => apiError(401, 'invalidCredentials', 'Invalid email or password.')))
    await loginAction({ ...credentials, guestCart: [TOP] })
    expect(callCount('POST /api/cart/merge')).toBe(0)
    expect(jar.getAll()).toEqual([])
  })

  it('merges the same way after registration (US2-2)', async () => {
    await expect(redirectTarget(registerAction({ ...newCustomer, guestCart: [TOP] }))).resolves.toBe('/')
    expect(serverCart()).toMatchObject([{ variantId: RIBBED_TOP_WHITE_S, quantity: 2 }])
    expect(outcome()?.ok).toBe(true)
  })
})
