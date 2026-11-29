import Link from 'next/link'
import type { ReactNode } from 'react'
import { STORE_NAME } from '@/lib/site'

interface SiteFooterProps {
  /** Category links (US1). */
  categoryLinks?: ReactNode
}

export function SiteFooter({ categoryLinks }: SiteFooterProps) {
  return (
    <footer className="mt-12 border-t bg-muted/40">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <div>
          <p className="font-semibold text-foreground">{STORE_NAME}</p>
          <p>Clothes and shoes. All prices in EGP. Cash on delivery.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            <li>
              <Link href="/products" className="hover:text-foreground">
                All products
              </Link>
            </li>
            {categoryLinks}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
