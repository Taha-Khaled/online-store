'use client'

import { useSyncExternalStore } from 'react'
import { ErrorMessage } from '@/components/layout/error-message'
import { I18nProvider } from '@/i18n/client'
import { browserLocale } from '@/i18n/browser'
import { DEFAULT_LOCALE, dir, type Locale } from '@/i18n/config'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'
import { STORE_NAME } from '@/lib/site'
import './globals.css'

const noSubscription = () => () => {}

/** The visitor's language from the browser; the server render (if any) uses the default. */
function useBrowserLocale(): Locale {
  return useSyncExternalStore(noSubscription, browserLocale, () => DEFAULT_LOCALE)
}

/**
 * Replaces the root layout when the layout itself fails (contracts/routes.md), so it has no
 * provider from the layout: it reads the language in the browser and sets its own lang and dir
 * (008 research R10).
 */
export default function GlobalError({ retry }: Readonly<{ error: unknown; retry: () => void }>) {
  const locale = useBrowserLocale()
  const dictionary = locale === 'ar' ? ar : en
  return (
    <html lang={locale} dir={dir(locale)}>
      <body>
        <title>{`${dictionary.errorPage.title} | ${STORE_NAME}`}</title>
        <I18nProvider locale={locale} dictionary={dictionary}>
          <main>
            <ErrorMessage retry={retry} />
          </main>
        </I18nProvider>
      </body>
    </html>
  )
}
