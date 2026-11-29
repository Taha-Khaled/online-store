import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import type { ReactNode } from 'react'
import { CategoryMenu } from '@/components/layout/category-menu'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { getCategories } from '@/lib/api/catalog'
import type { CategoryNode } from '@/lib/api/types'
import { STORE_NAME } from '@/lib/site'
import { cn } from '@/lib/utils'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })

export const metadata: Metadata = {
  title: { default: STORE_NAME, template: `%s | ${STORE_NAME}` },
  description: 'Clothes and shoes, delivered across Egypt. Prices in EGP, cash on delivery.',
}

/** The category tree, or none when the API is down: the page must still render (contracts/routes.md). */
async function loadCategories(): Promise<CategoryNode[]> {
  try {
    return await getCategories()
  } catch {
    return []
  }
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const categories = await loadCategories()

  return (
    <html lang="en" dir="ltr" className={cn('font-sans', geist.variable)}>
      <body className="flex min-h-dvh flex-col bg-background text-foreground antialiased">
        <SiteHeader categoryMenu={<CategoryMenu categories={categories} />} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
        <SiteFooter categories={categories} />
      </body>
    </html>
  )
}
