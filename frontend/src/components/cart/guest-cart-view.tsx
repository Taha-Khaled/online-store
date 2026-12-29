'use client'

import Link from 'next/link'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import type { CartLineView, CartView } from '@/lib/cart/cart-view'
import { resolveGuestCartAction } from '@/lib/cart/guest-actions'
import { clearGuestCart, removeFromGuestCart, setGuestQuantity, useGuestCart } from '@/lib/cart/guest-cart-store'
import type { GuestLine } from '@/lib/cart/guest-lines'
import { CartLines } from './cart-lines'
import { CartSummary } from './cart-summary'
import { ClearCartButton } from './clear-cart-button'
import { EmptyCart } from './empty-cart'

/** After login the visitor comes back to checkout with their cart merged (spec FR-016). */
export const GUEST_CHECKOUT_HREF = '/login?returnUrl=%2Fcheckout'

type Resolved = { lines: readonly GuestLine[]; cart: CartView | null }

const noSubscription = () => () => {}

/** False during server rendering and hydration, when the browser's cart cannot be read yet. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  )
}

function ResolveError() {
  const { cart } = useT()
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border p-6">
      <p role="alert">{cart.loadError}</p>
      <ClearCartButton onConfirm={clearGuestCart} />
    </div>
  )
}

/**
 * The visitor's cart: lines from the browser, details resolved by the store's server
 * (research R2). Changes are saved in the browser at once and resolved again.
 */
export function GuestCartView() {
  const { cart: m } = useT()
  const hydrated = useHydrated()
  const lines = useGuestCart()
  const [resolved, setResolved] = useState<Resolved | null>(null)

  useEffect(() => {
    if (lines.length === 0) return
    let current = true
    resolveGuestCartAction(lines).then((result) => {
      if (current) setResolved({ lines, cart: result.ok ? result.cart : null })
    })
    return () => {
      current = false
    }
  }, [lines])

  if (!hydrated) return <p className="text-muted-foreground">{m.loading}</p>
  if (lines.length === 0) return <EmptyCart />
  if (!resolved) return <p className="text-muted-foreground">{m.loading}</p>
  if (!resolved.cart) return <ResolveError />

  // While a change is being resolved, the previous details stay on screen with the controls disabled.
  const updating = resolved.lines !== lines
  const changeQuantity = (line: CartLineView, quantity: number) => setGuestQuantity(line.variantId, quantity)
  const remove = (line: CartLineView) => removeFromGuestCart(line.variantId)

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_20rem]" aria-busy={updating}>
      <div className="flex flex-col gap-4">
        <fieldset disabled={updating} className="contents">
          <CartLines lines={resolved.cart.lines} onQuantityChange={changeQuantity} onRemove={remove} />
        </fieldset>
        <div>
          <ClearCartButton onConfirm={clearGuestCart} disabled={updating} />
        </div>
      </div>
      <CartSummary cart={resolved.cart}>
        <Button asChild size="lg" className="h-11">
          <Link href={GUEST_CHECKOUT_HREF}>{m.logInToCheckout}</Link>
        </Button>
      </CartSummary>
    </div>
  )
}
