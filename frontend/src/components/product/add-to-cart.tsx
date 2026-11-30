'use client'

import { ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { addToGuestCart } from '@/lib/cart/guest-cart-store'
import type { AddResult } from '@/lib/cart/guest-lines'

/** Which cart the product page adds to: visitors the guest cart; admins none (spec FR-003). */
export type CartMode = 'guest' | 'none'

interface AddToCartProps {
  mode: CartMode
  slug: string
  /** The chosen variant when a color and an in-stock size are selected; otherwise null. */
  variant: { id: number; maxQuantity: number } | null
  quantity: number
}

function guestMessage({ kind, limit }: AddResult): string {
  switch (kind) {
    case 'added':
      return 'Added to your cart.'
    case 'capped':
      return `Added to your cart. You can have at most ${limit} of this item.`
    case 'atLimit':
      return `You already have the most you can buy of this item (${limit}).`
    default:
      return 'Your cart is full (30 different items).'
  }
}

/** Usable once a color and an in-stock size are chosen (spec FR-004, FR-005). */
export function AddToCart({ mode, slug, variant, quantity }: Readonly<AddToCartProps>) {
  const [message, setMessage] = useState<string | null>(null)
  if (mode === 'none') return null

  const add = () => {
    if (!variant) return
    setMessage(guestMessage(addToGuestCart({ variantId: variant.id, slug, quantity }, variant.maxQuantity)))
  }

  return (
    <div className="flex flex-col gap-2">
      <Button size="lg" className="h-11" disabled={!variant} onClick={add}>
        <ShoppingBag aria-hidden="true" />
        Add to cart
      </Button>
      {!variant && <p className="text-sm text-muted-foreground">Choose a size to add this item to your cart.</p>}
      <p role="status" className="min-h-5 text-sm">
        {message}
      </p>
    </div>
  )
}
