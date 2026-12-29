import Link from 'next/link'
import type { ReactNode } from 'react'
import { STORE_NAME } from '@/lib/site'
import { CartSlot, type CartSlotState } from './cart-slot'
import { LanguageSwitch } from './language-switch'
import { SearchBox } from './search-box'
import { ThemeToggle } from './theme-toggle'

interface SiteHeaderProps {
  /** Category navigation (US1). */
  categoryMenu?: ReactNode
  /** Login/register or the user's name with logout (US3). */
  accountMenu?: ReactNode
  /** Which cart the header shows (006); none when omitted. */
  cart?: CartSlotState
}

const NO_CART: CartSlotState = { mode: 'none' }

export function SiteHeader({ categoryMenu, accountMenu, cart = NO_CART }: Readonly<SiteHeaderProps>) {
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
        <div className="ms-auto flex items-center gap-2">
          <LanguageSwitch />
          <ThemeToggle />
          {accountMenu}
          <CartSlot cart={cart} />
        </div>
      </div>
    </header>
  )
}
