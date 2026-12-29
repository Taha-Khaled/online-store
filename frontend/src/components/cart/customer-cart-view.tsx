'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import { type ActionResult, clearCartAction, removeCartItemAction, updateCartItemAction } from '@/lib/cart/actions'
import type { CartLineView, CartView } from '@/lib/cart/cart-view'
import { CartLines } from './cart-lines'
import { CartSummary } from './cart-summary'
import { ClearCartButton } from './clear-cart-button'

const CLEAR_KEY = 'clear'

function CheckoutAction({ canCheckout }: Readonly<{ canCheckout: boolean }>) {
  const { cart } = useT()
  if (canCheckout) {
    return (
      <Button asChild size="lg" className="h-11">
        <Link href="/checkout">{cart.checkout}</Link>
      </Button>
    )
  }
  return (
    <>
      <Button size="lg" className="h-11" disabled>
        {cart.checkout}
      </Button>
      <p className="text-sm text-muted-foreground">{cart.fixItems}</p>
    </>
  )
}

/**
 * The customer's server cart with its controls. Each change is a Server Action; the page then
 * re-renders with the API's cart (research R5), so nothing here is computed in the browser.
 */
export function CustomerCartView({ cart }: Readonly<{ cart: CartView }>) {
  const [pending, startTransition] = useTransition()
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const run = (key: string, action: () => Promise<ActionResult>) => {
    setMessage(null)
    setPendingKey(key)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setMessage(result.message)
    })
  }

  const changeQuantity = (line: CartLineView, quantity: number) => {
    if (line.itemId !== null) run(line.key, () => updateCartItemAction({ itemId: line.itemId, quantity }))
  }
  const remove = (line: CartLineView) => {
    if (line.itemId !== null) run(line.key, () => removeCartItemAction({ itemId: line.itemId }))
  }

  const busyKey = pending ? pendingKey : null
  const shipping = cart.shipping

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_20rem]">
      <div className="flex flex-col gap-4">
        {message && (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {message}
          </p>
        )}
        <CartLines lines={cart.lines} onQuantityChange={changeQuantity} onRemove={remove} pendingKey={busyKey} />
        <div>
          <ClearCartButton onConfirm={() => run(CLEAR_KEY, clearCartAction)} disabled={busyKey === CLEAR_KEY} />
        </div>
      </div>
      <CartSummary cart={cart}>
        <CheckoutAction canCheckout={shipping?.canCheckout ?? false} />
      </CartSummary>
    </div>
  )
}
