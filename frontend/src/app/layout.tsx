import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import type { ReactNode } from 'react'
import { AccountMenu } from '@/components/layout/account-menu'
import type { CartSlotState } from '@/components/layout/cart-slot'
import { CategoryMenu } from '@/components/layout/category-menu'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { getCategoriesOrEmpty } from '@/lib/api/catalog'
import type { UserRole } from '@/lib/api/types'
import { getSession } from '@/lib/auth/session'
import { STORE_NAME } from '@/lib/site'
import { cn } from '@/lib/utils'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })

/** Visitors: the browser's guest cart; admins: no cart; customers: the server cart (006 research R6). */
function cartFor(role: UserRole | null): CartSlotState {
  if (role === null) return { mode: 'guest' }
  if (role === 'Admin') return { mode: 'none' }
  return { mode: 'customer', count: null }
}

export const metadata: Metadata = {
  title: { default: STORE_NAME, template: `%s | ${STORE_NAME}` },
  description: 'Clothes and shoes, delivered across Egypt. Prices in EGP, cash on delivery.',
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  // Categories are empty when the API is down, so the page still renders (contracts/routes.md "Layout").
  const [categories, session] = await Promise.all([getCategoriesOrEmpty(), getSession()])
  const user = session ? { fullName: session.user.fullName, role: session.user.role } : null

  return (
    <html lang="en" dir="ltr" className={cn('font-sans', geist.variable)}>
      <body className="flex min-h-dvh flex-col bg-background text-foreground antialiased">
        <SiteHeader
          categoryMenu={<CategoryMenu categories={categories} />}
          accountMenu={<AccountMenu user={user} />}
          cart={cartFor(user?.role ?? null)}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
        <SiteFooter categories={categories} />
      </body>
    </html>
  )
}
