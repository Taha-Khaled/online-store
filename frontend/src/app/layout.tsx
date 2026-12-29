import type { Metadata } from 'next'
import { Cairo, Geist } from 'next/font/google'
import { cookies } from 'next/headers'
import { unstable_rethrow } from 'next/navigation'
import type { ReactNode } from 'react'
import { AccountMenu } from '@/components/layout/account-menu'
import type { CartSlotState } from '@/components/layout/cart-slot'
import { CategoryMenu } from '@/components/layout/category-menu'
import { MergeResultNotice } from '@/components/layout/merge-result-notice'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { I18nProvider } from '@/i18n/client'
import { dir } from '@/i18n/config'
import { getDictionary, getI18n } from '@/i18n/server'
import { getCart } from '@/lib/api/cart'
import { getCategoriesOrEmpty } from '@/lib/api/catalog'
import type { UserRole } from '@/lib/api/types'
import { getSession } from '@/lib/auth/session'
import { unitCount } from '@/lib/cart/cart-view'
import { STORE_NAME } from '@/lib/site'
import { parseTheme, SYSTEM_THEME_SCRIPT, THEME_COOKIE } from '@/lib/theme'
import { cn } from '@/lib/utils'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })
// Arabic pages: an Arabic typeface (with Latin letters for product names) under the same variable (008 research R11).
const cairo = Cairo({ subsets: ['arabic', 'latin'], variable: '--font-sans' })

/** Units in the customer's server cart, or null when it cannot be read: the page must still render. */
async function customerCartCount(): Promise<number | null> {
  try {
    return unitCount((await getCart()).items)
  } catch (error) {
    unstable_rethrow(error)
    return null
  }
}

/** Visitors: the browser's guest cart; admins: no cart; customers: the server cart (006 research R6). */
async function cartFor(role: UserRole | null): Promise<CartSlotState> {
  if (role === null) return { mode: 'guest' }
  if (role === 'Admin') return { mode: 'none' }
  return { mode: 'customer', count: await customerCartCount() }
}

/** The visitor's stored theme, or null: the head script then follows the device (008 research R8). */
async function storedTheme() {
  return parseTheme((await cookies()).get(THEME_COOKIE)?.value)
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return {
    title: { default: STORE_NAME, template: `%s | ${STORE_NAME}` },
    description: t.meta.siteDescription,
  }
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  // Categories are empty when the API is down, so the page still renders (contracts/routes.md "Layout").
  const [categories, session, { locale }, theme] = await Promise.all([getCategoriesOrEmpty(), getSession(), getI18n(), storedTheme()])
  const user = session ? { fullName: session.user.fullName, role: session.user.role } : null
  const cart = await cartFor(user?.role ?? null)

  return (
    <html
      lang={locale}
      dir={dir(locale)}
      className={cn('font-sans', locale === 'ar' ? cairo.variable : geist.variable, theme === 'dark' && 'dark')}
      // The head script may add dark before React hydrates.
      suppressHydrationWarning
    >
      <head>{theme === null && <script dangerouslySetInnerHTML={{ __html: SYSTEM_THEME_SCRIPT }} />}</head>
      <body className="flex min-h-dvh flex-col bg-background text-foreground antialiased">
        {/* Client Components read the visitor's language from here: only that dictionary reaches the browser. */}
        <I18nProvider locale={locale} dictionary={getDictionary(locale)}>
          <SiteHeader
            categoryMenu={<CategoryMenu categories={categories} />}
            accountMenu={<AccountMenu user={user} />}
            cart={cart}
          />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
            {/* Clears the guest cart and reports the merge after login (006 research R4). */}
            <MergeResultNotice />
            {children}
          </main>
          <SiteFooter categories={categories} />
        </I18nProvider>
      </body>
    </html>
  )
}
