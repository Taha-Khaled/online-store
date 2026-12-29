import type { Locale } from '@/i18n/config'

const formats: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' }),
  // Month names in Arabic, Latin digits (the numeric medium style is ambiguous in Arabic).
  ar: new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    dateStyle: 'long',
    timeStyle: 'short',
    numberingSystem: 'latn',
  }),
}

/**
 * Shows a UTC date from the API in Cairo time (constitution V), e.g. "15 Jan 2026, 12:00" in English
 * and "15 يناير 2026 في 12:00 م" in Arabic.
 */
export function formatCairoDate(value: string | Date, locale: Locale = 'en'): string {
  return formats[locale].format(typeof value === 'string' ? new Date(value) : value)
}
