'use client'

import { ShoppingBag } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/client'
import type { Dictionary } from '@/i18n/dictionaries/en'
import { interpolate } from '@/i18n/format'
import { addToCartAction } from '@/lib/cart/actions'
import { addToGuestCart } from '@/lib/cart/guest-cart-store'
import type { AddResult } from '@/lib/cart/guest-lines'

/**
 * Which cart the product page adds to: visitors the browser's guest cart, customers the server cart
 * (spec FR-002, FR-006), admins none (FR-003).
 */
export type CartMode = 'guest' | 'customer' | 'none'

interface AddToCartProps {
  mode: CartMode
  slug: string
  /** The chosen variant when a color and an in-stock size are selected; otherwise null. */
  variant: { id: number; maxQuantity: number } | null
  quantity: number
}

function guestMessage({ kind, limit }: AddResult, m: Dictionary['product']): string {
  switch (kind) {
    case 'added':
      return m.added
    case 'capped':
      return interpolate(m.capped, { limit })
    case 'atLimit':
      return interpolate(m.atLimit, { limit })
    default:
      return m.cartFull
  }
}

/** Usable once a color and an in-stock size are chosen (spec FR-004, FR-005). */
export function AddToCart({ mode, slug, variant, quantity }: Readonly<AddToCartProps>) {
  const { product: m } = useI18n().t
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  if (mode === 'none') return null

  const addForCustomer = (variantId: number) => {
    startTransition(async () => {
      const result = await addToCartAction({ variantId, quantity, returnPath: `/products/${slug}` })
      setMessage(result.ok ? m.added : result.message)
    })
  }

  const add = () => {
    if (!variant) return
    setMessage(null)
    if (mode === 'customer') addForCustomer(variant.id)
    else setMessage(guestMessage(addToGuestCart({ variantId: variant.id, slug, quantity }, variant.maxQuantity), m))
  }

  return (
    <div className="flex flex-col gap-2">
      <Button size="lg" className="h-11" disabled={!variant || pending} onClick={add}>
        <ShoppingBag aria-hidden="true" />
        {m.addToCart}
      </Button>
      {!variant && <p className="text-sm text-muted-foreground">{m.chooseSizeToAdd}</p>}
      <p role="status" className="min-h-5 text-sm">
        {message}
      </p>
    </div>
  )
}
