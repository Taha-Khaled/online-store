import { render, type RenderOptions } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { I18nProvider } from '@/i18n/client'
import type { Locale } from '@/i18n/config'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'

// Components render in English without a provider; these helpers render them in a chosen language,
// as the root layout does.

export function withLocale(locale: Locale, ui: ReactNode) {
  return (
    <I18nProvider locale={locale} dictionary={locale === 'ar' ? ar : en}>
      {ui}
    </I18nProvider>
  )
}

/** `render` inside the I18nProvider (English by default) with the document's lang and dir set. */
export function renderWithI18n(ui: ReactElement, locale: Locale = 'en', options?: Omit<RenderOptions, 'wrapper'>) {
  document.documentElement.lang = locale
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
  return render(ui, {
    ...options,
    wrapper: ({ children }) => withLocale(locale, children),
  })
}
