import 'server-only'
import { cookies, headers } from 'next/headers'
import { unstable_rethrow } from 'next/navigation'
import { cache } from 'react'
import { DEFAULT_LOCALE, type Locale, LOCALE_COOKIE, localeFromAcceptLanguage, parseLocale } from './config'
import { ar } from './dictionaries/ar'
import { type Dictionary, en } from './dictionaries/en'
import { createI18n, type I18n } from './format'

// The visitor's language on the server: Server Components, metadata and Server Actions (008 research R1).

async function cookieLocale(): Promise<Locale | null> {
  try {
    return parseLocale((await cookies()).get(LOCALE_COOKIE)?.value)
  } catch (error) {
    // Rendering must stay dynamic; only "no request here" (e.g. a unit test) falls back.
    unstable_rethrow(error)
    return null
  }
}

async function acceptLanguage(): Promise<string | null> {
  try {
    return (await headers()).get('accept-language')
  } catch (error) {
    unstable_rethrow(error)
    return null
  }
}

/** The cookie's choice, else the browser's preferred language (Arabic or English), else English. */
export const getLocale = cache(async (): Promise<Locale> => {
  const chosen = await cookieLocale()
  if (chosen) return chosen
  const header = await acceptLanguage()
  return header === null ? DEFAULT_LOCALE : localeFromAcceptLanguage(header)
})

export function getDictionary(locale: Locale): Dictionary {
  return locale === 'ar' ? ar : en
}

/** Text, plural and money/date formatting in the visitor's language. */
export async function getI18n(): Promise<I18n<Dictionary>> {
  const locale = await getLocale()
  return createI18n(locale, getDictionary(locale))
}
