// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearSession, readUser, SESSION_COOKIES, writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse, customerUser } from '../../fixtures/auth'
import { createCookieJar } from '../../helpers/cookie-jar'

const NOW = Date.parse('2026-11-29T12:00:00Z')

function authAt(now: number) {
  vi.useFakeTimers({ now })
  const auth = authResponse(customerUser, { accessExpiresIn: 900, refreshExpiresIn: 7 * 24 * 3600 })
  vi.useRealTimers()
  return auth
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('writeSession', () => {
  it('writes the three cookies with max-age from each expiry', () => {
    const jar = createCookieJar()
    const auth = authAt(NOW)
    writeSession(jar, auth, NOW)

    expect(jar.get(SESSION_COOKIES.accessToken)?.value).toBe(auth.accessToken)
    expect(jar.get(SESSION_COOKIES.refreshToken)?.value).toBe(auth.refreshToken)
    expect(jar.options(SESSION_COOKIES.accessToken)).toMatchObject({ maxAge: 900 })
    expect(jar.options(SESSION_COOKIES.refreshToken)).toMatchObject({ maxAge: 604_800 })
    expect(jar.options(SESSION_COOKIES.user)).toMatchObject({ maxAge: 604_800 })
  })

  it('makes every cookie httpOnly, SameSite Lax and site-wide', () => {
    const jar = createCookieJar()
    writeSession(jar, authAt(NOW), NOW)
    for (const name of Object.values(SESSION_COOKIES)) {
      expect(jar.options(name)).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/' })
    }
  })

  it('sets Secure in production and not in development', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const prod = createCookieJar()
    writeSession(prod, authAt(NOW), NOW)
    expect(prod.options(SESSION_COOKIES.refreshToken)).toMatchObject({ secure: true })

    vi.stubEnv('NODE_ENV', 'development')
    const dev = createCookieJar()
    writeSession(dev, authAt(NOW), NOW)
    expect(dev.options(SESSION_COOKIES.refreshToken)).toMatchObject({ secure: false })
  })

  it('never uses a negative max-age for an already expired token', () => {
    const jar = createCookieJar()
    writeSession(jar, authAt(NOW), NOW + 3600 * 1000)
    expect(jar.options(SESSION_COOKIES.accessToken)).toMatchObject({ maxAge: 0 })
  })

  it('uses the current time by default', () => {
    const jar = createCookieJar()
    writeSession(jar, authResponse(customerUser, { accessExpiresIn: 900 }))
    const maxAge = jar.options(SESSION_COOKIES.accessToken)?.maxAge as number
    expect(maxAge).toBeGreaterThan(890)
    expect(maxAge).toBeLessThanOrEqual(900)
  })
})

describe('readUser', () => {
  it('round-trips the user written by writeSession', () => {
    const jar = createCookieJar()
    writeSession(jar, authResponse(adminUser), NOW)
    expect(readUser(jar)).toEqual(adminUser)
  })

  it('stores only id, name, email and role', () => {
    const jar = createCookieJar()
    const auth = authResponse(customerUser)
    writeSession(jar, { ...auth, user: { ...customerUser, extra: 'x' } as typeof customerUser }, NOW)
    expect(readUser(jar)).toEqual(customerUser)
  })

  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

  it.each([
    ['no cookie', undefined],
    ['not base64 JSON', '%%%'],
    ['JSON null', encode(null)],
    ['missing fields', encode({ id: 2, fullName: 'X' })],
    ['unknown role', encode({ ...customerUser, role: 'SuperAdmin' })],
    ['wrong id type', encode({ ...customerUser, id: '2' })],
  ])('returns null for %s', (_case, value) => {
    const jar = createCookieJar(value === undefined ? {} : { [SESSION_COOKIES.user]: value })
    expect(readUser(jar)).toBeNull()
  })
})

describe('clearSession', () => {
  it('deletes the three cookies and nothing else', () => {
    const jar = createCookieJar({ store_at: 'a', store_rt: 'r', store_user: 'u', theme: 'dark' })
    clearSession(jar)
    expect(jar.getAll()).toEqual([{ name: 'theme', value: 'dark' }])
  })
})

describe('with real Next.js cookie stores', () => {
  it('writes Set-Cookie headers on a NextResponse', async () => {
    const { NextResponse } = await import('next/server')
    const response = NextResponse.next()
    writeSession(response.cookies, authResponse(customerUser), NOW)
    const header = response.headers.getSetCookie().join('\n')
    expect(header).toMatch(/store_at=[^;]+; Path=\/; .*HttpOnly/i)
    expect(header).toMatch(/SameSite=lax/i)
  })

  it('updates the Cookie header of a NextRequest and reads the user back', async () => {
    const { NextRequest } = await import('next/server')
    const request = new NextRequest('http://store.test/account', { headers: { cookie: 'store_at=old' } })
    writeSession(request.cookies, authResponse(customerUser), NOW)
    expect(request.headers.get('cookie')).toContain('store_rt=refresh-2')
    expect(request.cookies.get('store_at')?.value).not.toBe('old')
    expect(readUser(request.cookies)).toEqual(customerUser)

    clearSession(request.cookies)
    expect(request.cookies.getAll()).toEqual([])
  })
})
