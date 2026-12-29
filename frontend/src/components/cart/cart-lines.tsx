'use client'

import { useT } from '@/i18n/client'
import type { CartLineView } from '@/lib/cart/cart-view'
import { CartLine } from './cart-line'

interface CartLinesProps {
  lines: readonly CartLineView[]
  /** Omit both callbacks for a read-only list. */
  onQuantityChange?: (line: CartLineView, quantity: number) => void
  onRemove?: (line: CartLineView) => void
  /** The key of the line being saved, if any. */
  pendingKey?: string | null
}

export function CartLines({ lines, onQuantityChange, onRemove, pendingKey = null }: Readonly<CartLinesProps>) {
  const { cart } = useT()
  return (
    <ul aria-label={cart.items} className="flex flex-col">
      {lines.map((line) => (
        <CartLine
          key={line.key}
          line={line}
          onQuantityChange={onQuantityChange && ((quantity) => onQuantityChange(line, quantity))}
          onRemove={onRemove && (() => onRemove(line))}
          pending={pendingKey === line.key}
        />
      ))}
    </ul>
  )
}
