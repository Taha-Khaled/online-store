import type { ReactNode } from 'react'
import type { CartView } from '@/lib/cart/cart-view'
import { formatMoney } from '@/lib/format/money'

interface CartSummaryProps {
  cart: Pick<CartView, 'subtotal' | 'shipping'>
  /** The checkout action (a link or a button). */
  children?: ReactNode
}

/**
 * Subtotal of available lines; for a customer also the API's shipping fee and total. The guest
 * cart has no shipping block: the fee is a backend setting, never hard-coded here (spec FR-012).
 */
export function CartSummary({ cart, children }: Readonly<CartSummaryProps>) {
  return (
    <section aria-label="Order summary" className="flex flex-col gap-4 rounded-lg border p-5">
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2">
        <dt>Subtotal</dt>
        <dd className="text-right tabular-nums">{formatMoney(cart.subtotal)}</dd>
        {cart.shipping && (
          <>
            <dt>Shipping</dt>
            <dd className="text-right tabular-nums">{formatMoney(cart.shipping.fee)}</dd>
            <dt className="font-semibold">Total</dt>
            <dd className="text-right font-semibold tabular-nums">{formatMoney(cart.shipping.total)}</dd>
          </>
        )}
      </dl>
      {!cart.shipping && <p className="text-sm text-muted-foreground">Shipping is added at checkout.</p>}
      {children}
    </section>
  )
}
