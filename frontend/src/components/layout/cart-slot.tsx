import { CartLink } from './cart-link'
import { GuestCartCount } from './guest-cart-count'

/**
 * Who has which cart (research R6): visitors the browser's guest cart, customers the server cart
 * (count from the server render; null when it could not be read), admins none (spec FR-003).
 */
export type CartSlotState = { mode: 'guest' } | { mode: 'customer'; count: number | null } | { mode: 'none' }

export function CartSlot({ cart }: Readonly<{ cart: CartSlotState }>) {
  switch (cart.mode) {
    case 'guest':
      return <GuestCartCount />
    case 'customer':
      return <CartLink count={cart.count} />
    default:
      return null
  }
}
