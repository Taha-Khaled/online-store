'use client'

import { Minus, Plus, Trash2 } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/client'
import type { Dictionary } from '@/i18n/dictionaries/en'
import { interpolate } from '@/i18n/format'
import type { CartLineStatus } from '@/lib/api/types'
import type { CartLineView } from '@/lib/cart/cart-view'
import { imageAlt, isPlaceholder } from '@/lib/images'

export interface CartLineProps {
  line: CartLineView
  /** Omitted for a read-only line (checkout summary). */
  onQuantityChange?: (quantity: number) => void
  onRemove?: () => void
  /** Disables the controls while a change to this line is being saved. */
  pending?: boolean
}

type CartMessages = Dictionary['cart']

function statusMessage(status: CartLineStatus, maxQuantity: number, m: CartMessages): string | null {
  switch (status) {
    case 'quantityReduced':
      return interpolate(m.onlyLeft, { count: maxQuantity })
    case 'outOfStock':
      return m.outOfStock
    case 'unavailable':
      return m.unavailable
    default:
      return null
  }
}

/** Out-of-stock and unavailable lines can only be removed. */
function canChangeQuantity(status: CartLineStatus): boolean {
  return status === 'available' || status === 'quantityReduced'
}

function ProductName({ line, name }: Readonly<{ line: CartLineView; name: string }>) {
  if (!line.slug) return <bdi className="font-medium">{name}</bdi>
  return (
    <Link href={`/products/${line.slug}`} className="font-medium hover:underline">
      <bdi>{name}</bdi>
    </Link>
  )
}

function QuantityStepper({ line, name, onChange, pending, m }: Readonly<{
  line: CartLineView
  name: string
  onChange: (quantity: number) => void
  pending: boolean
  m: CartMessages
}>) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label={interpolate(m.quantityOf, { name })}>
      <Button
        variant="outline"
        size="icon"
        aria-label={interpolate(m.decreaseOf, { name })}
        disabled={pending || line.quantity <= 1}
        onClick={() => onChange(line.quantity - 1)}
      >
        <Minus aria-hidden="true" />
      </Button>
      <output aria-live="polite" className="min-w-6 text-center tabular-nums">
        {line.quantity}
      </output>
      <Button
        variant="outline"
        size="icon"
        aria-label={interpolate(m.increaseOf, { name })}
        // A reduced line sits above its maximum: it can only go down (tasks.md T010).
        disabled={pending || line.quantity >= line.maxQuantity}
        onClick={() => onChange(line.quantity + 1)}
      >
        <Plus aria-hidden="true" />
      </Button>
    </div>
  )
}

/** One cart line, shared by the guest and customer carts (research R3). */
export function CartLine({ line, onQuantityChange, onRemove, pending = false }: Readonly<CartLineProps>) {
  const { t, money } = useI18n()
  const m = t.cart
  const name = line.productName ?? m.unavailableItem
  const message = statusMessage(line.status, line.maxQuantity, m)
  const details = [line.colorName, line.sizeName].filter(Boolean).join(' / ')

  return (
    <li className="flex gap-4 border-b py-4 last:border-b-0">
      <div className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-md bg-muted">
        <Image
          src={line.imageSrc}
          alt={imageAlt(name, line.colorName ?? undefined)}
          fill
          sizes="80px"
          unoptimized={isPlaceholder(line.imageSrc)}
          className="object-cover"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-0.5">
            <ProductName line={line} name={name} />
            {details && <bdi className="text-sm text-muted-foreground">{details}</bdi>}
            {line.unitPrice !== null && <span className="text-sm">{money(line.unitPrice)}</span>}
          </div>
          {line.lineTotal !== null && <span className="font-semibold tabular-nums">{money(line.lineTotal)}</span>}
        </div>

        {message && <p className="text-sm text-destructive">{message}</p>}

        <div className="flex flex-wrap items-center gap-3">
          {onQuantityChange && canChangeQuantity(line.status) && (
            <QuantityStepper line={line} name={name} onChange={onQuantityChange} pending={pending} m={m} />
          )}
          {!onQuantityChange && (
            <span className="text-sm text-muted-foreground">{interpolate(m.quantity, { count: line.quantity })}</span>
          )}
          {onRemove && (
            <Button variant="ghost" size="sm" disabled={pending} onClick={onRemove} aria-label={interpolate(m.removeItem, { name })}>
              <Trash2 aria-hidden="true" />
              {m.remove}
            </Button>
          )}
        </div>
      </div>
    </li>
  )
}
