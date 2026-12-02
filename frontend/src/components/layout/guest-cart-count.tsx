'use client'

import { useGuestUnitCount } from '@/lib/cart/guest-cart-store'
import { CartLink } from './cart-link'

/** The visitor's cart link: the count comes from the browser's guest cart and follows other tabs. */
export function GuestCartCount() {
  return <CartLink count={useGuestUnitCount()} />
}
