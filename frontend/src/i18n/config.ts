// Languages of the storefront and the admin area (008 research R1). Pure: used by the server and the browser alike.
// The locale lives in a cookie (no URL prefix); without one, the browser's Accept-Language decides.

export const LOCALES = ['en', 'ar'] as const
export type Locale = (typeof LOCALES)[number]
export type Direction = 'ltr' | 'rtl'

export const DEFAULT_LOCALE: Locale = 'en'
export const LOCALE_COOKIE = 'locale'
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

/** Each language in its own name: what the language switch shows (never translated). */
export const LANGUAGE_NAMES: Record<Locale, string> = { en: 'English', ar: 'العربية' }

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
}

/** The stored choice, or null when there is none (or it is not one we know). */
export function parseLocale(value: string | undefined | null): Locale | null {
  return isLocale(value) ? value : null
}

export function dir(locale: Locale): Direction {
  return locale === 'ar' ? 'rtl' : 'ltr'
}

/** The `document.cookie` string that stores the choice for a year. */
export function localeCookie(locale: Locale): string {
  return `${LOCALE_COOKIE}=${locale}; Max-Age=${ONE_YEAR_SECONDS}; Path=/; SameSite=Lax`
}

interface LanguageRange {
  language: string
  quality: number
  order: number
}

function parseRange(part: string, order: number): LanguageRange | null {
  const [tag, ...params] = part.trim().split(';')
  const language = tag.trim().toLowerCase().split('-')[0]
  if (!language) return null
  const q = params.map((param) => param.trim()).find((param) => param.startsWith('q='))
  const quality = q === undefined ? 1 : Number(q.slice(2))
  return Number.isFinite(quality) && quality > 0 ? { language, quality, order } : null
}

/**
 * Arabic when the browser prefers it over English (the first of our languages in its preference
 * order, by quality then position); otherwise English.
 */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE
  const ranges = header
    .split(',')
    .map(parseRange)
    .filter((range): range is LanguageRange => range !== null)
    .sort((a, b) => b.quality - a.quality || a.order - b.order)
  const preferred = ranges.find((range) => isLocale(range.language))
  return preferred ? (preferred.language as Locale) : DEFAULT_LOCALE
}
