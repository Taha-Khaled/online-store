import type { Locale } from '@/i18n/config'

const formats: Record<Locale, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP' }),
  // Arabic text with Latin digits, as Egyptian shops usually write prices.
  ar: new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'EGP', numberingSystem: 'latn' }),
}

/**
 * Formats an amount in Egyptian pounds, e.g. 350 → "EGP 350.00" (non-breaking space) in English and
 * "350.00 ج.م." in Arabic.
 */
export function formatMoney(amount: number, locale: Locale = 'en'): string {
  return formats[locale].format(amount)
}
