// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'
import { getDictionary, getI18n, getLocale } from '@/i18n/server'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'

let jar: CookieJar
let requestHeaders: Headers
let failCookies: Error | null = null

vi.mock('next/headers', () => ({
  cookies: async () => {
    if (failCookies) throw failCookies
    return jar
  },
  headers: async () => requestHeaders,
}))

beforeEach(() => {
  jar = createCookieJar()
  requestHeaders = new Headers()
  failCookies = null
})

describe('getLocale', () => {
  it('uses the stored choice first', async () => {
    jar = createCookieJar({ locale: 'ar' })
    requestHeaders = new Headers({ 'accept-language': 'en-US' })
    await expect(getLocale()).resolves.toBe('ar')

    jar = createCookieJar({ locale: 'en' })
    requestHeaders = new Headers({ 'accept-language': 'ar-EG' })
    await expect(getLocale()).resolves.toBe('en')
  })

  it("follows the browser's Accept-Language when there is no choice", async () => {
    requestHeaders = new Headers({ 'accept-language': 'ar-EG,ar;q=0.9,en;q=0.8' })
    await expect(getLocale()).resolves.toBe('ar')
    requestHeaders = new Headers({ 'accept-language': 'en-GB,ar;q=0.5' })
    await expect(getLocale()).resolves.toBe('en')
  })

  it('ignores an unknown cookie value', async () => {
    jar = createCookieJar({ locale: 'fr' })
    requestHeaders = new Headers({ 'accept-language': 'ar' })
    await expect(getLocale()).resolves.toBe('ar')
  })

  it('defaults to English without a cookie or Accept-Language', async () => {
    await expect(getLocale()).resolves.toBe('en')
  })

  it('defaults to English outside a request (no cookies, no headers)', async () => {
    failCookies = new Error('`cookies` was called outside a request scope.')
    await expect(getLocale()).resolves.toBe('en')
  })

  it("rethrows Next.js's own signals, so pages stay dynamic", async () => {
    failCookies = Object.assign(new Error('NEXT_REDIRECT'), { digest: 'NEXT_REDIRECT;replace;/x;307;' })
    await expect(getLocale()).rejects.toThrow('NEXT_REDIRECT')
  })
})

describe('getDictionary / getI18n', () => {
  it('returns the dictionary of the locale', () => {
    expect(getDictionary('ar')).toBe(ar)
    expect(getDictionary('en')).toBe(en)
  })

  it('formats in the visitor language', async () => {
    jar = createCookieJar({ locale: 'ar' })
    const i18n = await getI18n()
    expect(i18n.locale).toBe('ar')
    expect(i18n.dir).toBe('rtl')
    expect(i18n.t).toBe(ar)
    expect(i18n.plural(i18n.t.header.cartWithCount, 3)).toBe('السلة، 3 قطع')
    expect(i18n.money(650)).toContain('650.00\u00a0ج.م.')
  })
})
