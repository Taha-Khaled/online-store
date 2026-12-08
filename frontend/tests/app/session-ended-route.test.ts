// @vitest-environment node
import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { GET } from '@/app/auth/session-ended/route'

function call(query: string, origin = 'http://store.test') {
  const request = new NextRequest(`${origin}/auth/session-ended${query}`, {
    headers: { cookie: 'store_at=a; store_rt=r; store_user=u' },
  })
  return GET(request)
}

function deletedCookies(response: Response): string[] {
  return response.headers
    .getSetCookie()
    .filter((cookie) => /Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(cookie))
    .map((cookie) => cookie.split('=')[0])
}

describe('GET /auth/session-ended', () => {
  it('deletes the three session cookies and goes to login with the return path', () => {
    const response = call('?returnUrl=%2Faccount')
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe('/login?returnUrl=%2Faccount')
    expect(deletedCookies(response).sort()).toEqual(['store_at', 'store_rt', 'store_user'])
    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  it('never puts the internal host of a reverse proxy in the redirect', () => {
    const response = call('?returnUrl=%2Fproducts%2Flinen-summer-shirt', 'https://localhost:12190')
    expect(response.headers.get('location')).toBe('/login?returnUrl=%2Fproducts%2Flinen-summer-shirt')
  })

  it.each(['?returnUrl=https%3A%2F%2Fevil.com', '?returnUrl=%2F%2Fevil.com', '', '?returnUrl=%2F'])(
    'goes to plain login for %j',
    (query) => {
      expect(call(query).headers.get('location')).toBe('/login')
    },
  )
})
