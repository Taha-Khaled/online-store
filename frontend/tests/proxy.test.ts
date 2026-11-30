// @vitest-environment node
import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { writeSession } from '@/lib/auth/cookies'
import { config, proxy } from '@/proxy'
import { adminUser, authResponse, customerUser } from './fixtures/auth'

const STORE = 'http://store.test'

type Who = 'visitor' | 'customer' | 'admin'

function request(path: string, who: Who = 'visitor'): NextRequest {
  const req = new NextRequest(`${STORE}${path}`)
  if (who === 'customer') writeSession(req.cookies, authResponse(customerUser))
  if (who === 'admin') writeSession(req.cookies, authResponse(adminUser))
  return req
}

const location = (response: Response) => response.headers.get('location')
const rewrittenTo = (response: Response) => response.headers.get('x-middleware-rewrite')
const passesThrough = (response: Response) => response.headers.get('x-middleware-next') === '1'

describe('proxy route protection', () => {
  it('sends a visitor from /account to login and back (AC9)', () => {
    const response = proxy(request('/account'))
    expect(response.status).toBe(307)
    expect(location(response)).toBe(`${STORE}/login?returnUrl=%2Faccount`)
  })

  it('lets a customer open /account', () => {
    expect(passesThrough(proxy(request('/account', 'customer')))).toBe(true)
  })

  it('shows a customer the not-allowed page on /admin with status 403, keeping the URL (AC9)', () => {
    const response = proxy(request('/admin', 'customer'))
    expect(response.status).toBe(403)
    expect(rewrittenTo(response)).toBe(`${STORE}/not-allowed`)
    expect(location(response)).toBeNull()
  })

  it('lets an admin open /admin and sends them from /login and /account to /admin (AC9)', () => {
    expect(passesThrough(proxy(request('/admin', 'admin')))).toBe(true)
    expect(location(proxy(request('/login', 'admin')))).toBe(`${STORE}/admin`)
    expect(location(proxy(request('/account', 'admin')))).toBe(`${STORE}/admin`)
  })

  it('sends a logged-in customer away from /register to a safe returnUrl only', () => {
    expect(location(proxy(request('/register?returnUrl=%2Faccount', 'customer')))).toBe(`${STORE}/account`)
    expect(location(proxy(request('/login?returnUrl=%2F%2Fevil.com', 'customer')))).toBe(`${STORE}/`)
  })

  it('treats a user cookie without a refresh token as a visitor', () => {
    const req = request('/account', 'customer')
    req.cookies.delete('store_rt')
    expect(location(proxy(req))).toBe(`${STORE}/login?returnUrl=%2Faccount`)
  })

  it('treats an unreadable user cookie as a visitor', () => {
    const req = request('/admin', 'customer')
    req.cookies.set('store_user', 'tampered')
    expect(location(proxy(req))).toBe(`${STORE}/login?returnUrl=%2Fadmin`)
  })

  it('lets public pages through for everyone', () => {
    expect(passesThrough(proxy(request('/products?category=shoes')))).toBe(true)
    expect(passesThrough(proxy(request('/', 'admin')))).toBe(true)
  })

  it('does not loop for a stale session: session-ended passes, then /login without cookies stays (U1)', () => {
    expect(passesThrough(proxy(request('/auth/session-ended?returnUrl=%2Faccount', 'customer')))).toBe(true)
    expect(passesThrough(proxy(request('/login?returnUrl=%2Faccount')))).toBe(true)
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
