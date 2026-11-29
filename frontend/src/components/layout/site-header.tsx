import Link from 'next/link'
import type { ReactNode } from 'react'
import { STORE_NAME } from '@/lib/site'
import { CartSlot } from './cart-slot'
import { SearchBox } from './search-box'

interface SiteHeaderProps {
  /** Category navigation (US1). */
  categoryMenu?: ReactNode
  /** Login/register or the user's name with logout (US3). */
  accountMenu?: ReactNode
}

export function SiteHeader({ categoryMenu, accountMenu }: Readonly<SiteHeaderProps>) {
  return (
    <header className="relative border-b bg-background">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
        {categoryMenu}
        <Link href="/" className="text-lg font-semibold tracking-tight">
          {STORE_NAME}
        </Link>
        <div className="order-last w-full sm:order-none sm:max-w-md sm:flex-1">
          <SearchBox />
        </div>
        <div className="ml-auto flex items-center gap-2">
          {accountMenu}
          <CartSlot />
        </div>
      </div>
    </header>
  )
}
