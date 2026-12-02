// @vitest-environment node
import { delay, http, HttpResponse } from 'msw'
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { SESSION_COOKIES, writeSession } from '@/lib/auth/cookies'
import { resetRenewalState } from '@/lib/auth/renewal'
import { config, proxy } from '@/proxy'
import { adminUser, authResponse, customerUser } from './fixtures/auth'
import { apiError } from './msw/handlers'
import { server } from './msw/server'

const STORE = 'http://store.test'
const REFRESH = 'http://api.test/api/auth/refresh'

type Who = 'visitor' | 'customer' | 'admin'

/** A request with a session whose access token expires in `accessExpiresIn` seconds. */
function request(path: string, who: Who = 'visitor', accessExpiresIn = 900): NextRequest {
  const req = new NextRequest(`${STORE}${path}`)
  const user = who === 'admin' ? adminUser : customerUser
  if (who !== 'visitor') writeSession(req.cookies, authResponse(user, { accessExpiresIn, refreshToken: 'rt-old' }))
  return req
}

const location = (response: Response) => response.headers.get('location')
const rewrittenTo = (response: Response) => response.headers.get('x-middleware-rewrite')
const passesThrough = (response: Response) => response.headers.get('x-middleware-next') === '1'
/** The Cookie header the page will see (only present when the proxy changed it). */
const forwardedCookies = (response: Response) => response.headers.get('x-middleware-request-cookie') ?? ''
const setCookies = (response: Response) => response.headers.getSetCookie()
const cookieValue = (response: Response, name: string) =>
  setCookies(response)
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.split(';')[0]
    .slice(name.length + 1)
const deleted = (response: Response) =>
  setCookies(response)
    .filter((cookie) => /Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(cookie))
    .map((cookie) => cookie.split('=')[0])
    .sort()

/** Refresh endpoint that takes 50 ms, counts calls and rotates to `rt-new`. */
function countingRefresh(respond = () => HttpResponse.json(authResponse(customerUser, { refreshToken: 'rt-new' }))) {
  const calls: unknown[] = []
  server.use(
    http.post(REFRESH, async ({ request }) => {
      calls.push(await request.json())
      await delay(50)
      return respond()
    }),
  )
  return calls
}

beforeEach(() => resetRenewalState())

describe('proxy route protection', () => {
  it('sends a visitor from /account to login and back (AC9)', async () => {
    const response = await proxy(request('/account'))
    expect(response.status).toBe(307)
    expect(location(response)).toBe(`${STORE}/login?returnUrl=%2Faccount`)
  })

  it('lets a customer open /account without touching cookies', async () => {
    const response = await proxy(request('/account', 'customer'))
    expect(passesThrough(response)).toBe(true)
    expect(setCookies(response)).toEqual([])
    expect(forwardedCookies(response)).toBe('')
  })

  it('shows a customer the not-allowed page on /admin with status 403, keeping the URL (AC9)', async () => {
    const response = await proxy(request('/admin', 'customer'))
    expect(response.status).toBe(403)
    expect(rewrittenTo(response)).toBe(`${STORE}/not-allowed`)
    expect(location(response)).toBeNull()
  })

  it('lets an admin open /admin and sends them from /login and /account to /admin (AC9)', async () => {
    expect(passesThrough(await proxy(request('/admin', 'admin')))).toBe(true)
    expect(location(await proxy(request('/login', 'admin')))).toBe(`${STORE}/admin`)
    expect(location(await proxy(request('/account', 'admin')))).toBe(`${STORE}/admin`)
  })

  it('sends a visitor from /checkout to login and an admin from /cart and /checkout to /admin (006)', async () => {
    expect(location(await proxy(request('/checkout')))).toBe(`${STORE}/login?returnUrl=%2Fcheckout`)
    expect(passesThrough(await proxy(request('/checkout', 'customer')))).toBe(true)
    expect(passesThrough(await proxy(request('/cart')))).toBe(true)
    expect(location(await proxy(request('/cart', 'admin')))).toBe(`${STORE}/admin`)
    expect(location(await proxy(request('/checkout', 'admin')))).toBe(`${STORE}/admin`)
  })

  it('sends a logged-in customer away from /register to a safe returnUrl only', async () => {
    expect(location(await proxy(request('/register?returnUrl=%2Faccount', 'customer')))).toBe(`${STORE}/account`)
    expect(location(await proxy(request('/login?returnUrl=%2F%2Fevil.com', 'customer')))).toBe(`${STORE}/`)
  })

  it('treats a user cookie without a refresh token as a visitor', async () => {
    const req = request('/account', 'customer')
    req.cookies.delete(SESSION_COOKIES.refreshToken)
    expect(location(await proxy(req))).toBe(`${STORE}/login?returnUrl=%2Faccount`)
  })

  it('treats an unreadable user cookie as a visitor', async () => {
    const req = request('/admin', 'customer')
    req.cookies.set(SESSION_COOKIES.user, 'tampered')
    expect(location(await proxy(req))).toBe(`${STORE}/login?returnUrl=%2Fadmin`)
  })

  it('lets public pages through for everyone', async () => {
    expect(passesThrough(await proxy(request('/products?category=shoes')))).toBe(true)
    expect(passesThrough(await proxy(request('/', 'admin')))).toBe(true)
  })

  it('does not loop for a stale session: session-ended passes, then /login without cookies stays (U1)', async () => {
    expect(passesThrough(await proxy(request('/auth/session-ended?returnUrl=%2Faccount', 'customer')))).toBe(true)
    expect(passesThrough(await proxy(request('/login?returnUrl=%2Faccount')))).toBe(true)
  })
})

describe('proxy session renewal (FR-007–FR-009)', () => {
  it('makes exactly one refresh call for 5 parallel requests with an expired access token (AC12)', async () => {
    const calls = countingRefresh()
    const responses = await Promise.all(
      ['/', '/products', '/account', '/products/classic-cotton-t-shirt', '/'].map((path) =>
        proxy(request(path, 'customer', -60)),
      ),
    )
    expect(calls).toEqual([{ refreshToken: 'rt-old' }])
    const newAccessTokens = new Set(responses.map((response) => cookieValue(response, SESSION_COOKIES.accessToken)))
    expect(newAccessTokens.size).toBe(1)
    for (const response of responses) {
      expect(cookieValue(response, SESSION_COOKIES.refreshToken)).toBe('rt-new')
      expect(forwardedCookies(response)).toContain('store_rt=rt-new')
    }
  })

  it('renews when the access cookie is missing, and the page renders with the new token (AC11)', async () => {
    countingRefresh()
    const req = request('/account', 'customer')
    req.cookies.delete(SESSION_COOKIES.accessToken)
    const response = await proxy(req)
    expect(passesThrough(response)).toBe(true)
    const newAccess = cookieValue(response, SESSION_COOKIES.accessToken)
    expect(newAccess).toBeTruthy()
    expect(forwardedCookies(response)).toContain(`store_at=${newAccess}`)
    expect(setCookies(response).every((cookie) => /HttpOnly/i.test(cookie))).toBe(true)
  })

  it('renews an access token that expires within 30 seconds', async () => {
    const calls = countingRefresh()
    await proxy(request('/', 'customer', 20))
    expect(calls).toHaveLength(1)
  })

  it('does not refresh an access token with more than 30 seconds left', async () => {
    const calls = countingRefresh()
    await proxy(request('/', 'customer', 45))
    expect(calls).toHaveLength(0)
  })

  it('does not refresh without a refresh token', async () => {
    const calls = countingRefresh()
    await proxy(request('/account'))
    expect(calls).toHaveLength(0)
  })

  it('applies renewed cookies to redirects too', async () => {
    countingRefresh()
    const response = await proxy(request('/login', 'customer', -60))
    expect(location(response)).toBe(`${STORE}/`)
    expect(cookieValue(response, SESSION_COOKIES.refreshToken)).toBe('rt-new')
  })

  it('applies renewed cookies to the not-allowed rewrite', async () => {
    countingRefresh()
    const response = await proxy(request('/admin', 'customer', -60))
    expect(response.status).toBe(403)
    expect(cookieValue(response, SESSION_COOKIES.refreshToken)).toBe('rt-new')
    expect(forwardedCookies(response)).toContain('store_rt=rt-new')
  })

  it('clears the three cookies when the API rejects the refresh token, and treats the user as a visitor', async () => {
    const calls = countingRefresh(() => apiError(401, 'invalidRefreshToken', 'Invalid refresh token.'))
    const responses = await Promise.all([proxy(request('/account', 'customer', -60)), proxy(request('/', 'customer', -60))])
    expect(calls).toHaveLength(1)
    expect(location(responses[0])).toBe(`${STORE}/login?returnUrl=%2Faccount`)
    for (const response of responses) expect(deleted(response)).toEqual(['store_at', 'store_rt', 'store_user'])
    expect(forwardedCookies(responses[1])).not.toContain('store_rt')
  })

  it('keeps the cookies but renders as a visitor when the API cannot be reached', async () => {
    countingRefresh(() => HttpResponse.error())
    const account = await proxy(request('/account', 'customer', -60))
    expect(location(account)).toBe(`${STORE}/login?returnUrl=%2Faccount`)
    expect(setCookies(account)).toEqual([])

    const home = await proxy(request('/', 'customer', -60))
    expect(passesThrough(home)).toBe(true)
    expect(setCookies(home)).toEqual([])
    expect(forwardedCookies(home)).not.toContain('store_rt')
  })
})

describe('proxy matcher', () => {
  const matcher = new RegExp(`^${config.matcher[0]}$`)

  it.each(['/', '/products', '/account', '/admin/orders', '/auth/session-ended', '/login'])('runs for %s', (path) => {
    expect(matcher.test(path)).toBe(true)
  })

  it.each(['/_next/static/chunks/app.js', '/_next/image', '/favicon.ico', '/placeholder.svg'])('skips %s', (path) => {
    expect(matcher.test(path)).toBe(false)
  })
})
