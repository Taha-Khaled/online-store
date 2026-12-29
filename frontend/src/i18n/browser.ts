import { type Locale, LOCALE_COOKIE, localeFromAcceptLanguage, parseLocale } from './config'

/**
 * The visitor's language read in the browser, for the rare page rendered without the root layout
 * (global-error): the stored choice, else the browser's preferred languages, else English.
 */
export function browserLocale(): Locale {
  const prefix = `${LOCALE_COOKIE}=`
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(prefix))
    ?.slice(prefix.length)
  return parseLocale(cookie) ?? localeFromAcceptLanguage(navigator.languages.join(','))
}
