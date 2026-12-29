import { describe, expect, it } from 'vitest'
import {
  dir,
  isLocale,
  LANGUAGE_NAMES,
  LOCALE_COOKIE,
  localeCookie,
  localeFromAcceptLanguage,
  parseLocale,
} from '@/i18n/config'

describe('locales', () => {
  it('knows English and Arabic only', () => {
    expect(isLocale('en')).toBe(true)
    expect(isLocale('ar')).toBe(true)
    expect(isLocale('fr')).toBe(false)
    expect(isLocale(undefined)).toBe(false)
    expect(isLocale(1)).toBe(false)
  })

  it.each([
    ['ar', 'ar'],
    ['en', 'en'],
    ['AR', null],
    ['', null],
    [undefined, null],
    [null, null],
  ])('parses the cookie value %o as %o', (value, expected) => {
    expect(parseLocale(value)).toBe(expected)
  })

  it('writes Arabic right to left and English left to right', () => {
    expect(dir('ar')).toBe('rtl')
    expect(dir('en')).toBe('ltr')
  })

  it('names each language in itself', () => {
    expect(LANGUAGE_NAMES).toEqual({ en: 'English', ar: 'العربية' })
  })

  it('stores the choice in a year-long, site-wide, SameSite=Lax cookie', () => {
    expect(LOCALE_COOKIE).toBe('locale')
    expect(localeCookie('ar')).toBe('locale=ar; Max-Age=31536000; Path=/; SameSite=Lax')
  })
})

describe('localeFromAcceptLanguage', () => {
  it.each([
    ['ar', 'ar'],
    ['ar-EG,ar;q=0.9,en;q=0.8', 'ar'],
    ['en-US,en;q=0.9,ar;q=0.8', 'en'],
    ['fr-FR, ar;q=0.8, en;q=0.5', 'ar'],
    ['fr-FR, en;q=0.8, ar;q=0.5', 'en'],
    ['en;q=0.5, ar;q=0.9', 'ar'],
    ['ar;q=0, en;q=0.1', 'en'],
    ['de, fr', 'en'],
    ['*', 'en'],
    ['ar;q=abc', 'en'],
    [' , ;q=1', 'en'],
    ['', 'en'],
    [null, 'en'],
    [undefined, 'en'],
  ])('%o → %o', (header, expected) => {
    expect(localeFromAcceptLanguage(header)).toBe(expected)
  })
})
