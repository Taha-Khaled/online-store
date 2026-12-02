import Link from 'next/link'
import type { CartLineStatus } from '@/lib/api/types'
import type { ChangedItem } from '@/lib/orders/actions'

function statusText(status: CartLineStatus, maxQuantity: number): string {
  if (status === 'unavailable') return 'no longer available'
  if (status === 'outOfStock' || maxQuantity === 0) return 'out of stock'
  return `only ${maxQuantity} available`
}

/**
 * What changed in the cart since the customer opened checkout (409 `cartChanged`, spec AC 7): nothing
 * was ordered and nothing charged; they fix the cart and try again.
 */
export function ChangedItems({ items }: Readonly<{ items: readonly ChangedItem[] }>) {
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
      <p className="font-medium">Your order was not placed: some items in your cart changed.</p>
      {items.length > 0 && (
        <ul className="list-disc pl-5">
          {items.map((item, index) => {
            const details = [item.colorName, item.sizeName].filter(Boolean).join(' / ')
            return (
              // Items have no id of their own; the list never changes while it is shown.
              <li key={index}>
                {item.name}
                {details && ` (${details})`} — {statusText(item.status, item.maxQuantity)}
              </li>
            )
          })}
        </ul>
      )}
      <Link href="/cart" className="font-medium underline underline-offset-4">
        Review your cart
      </Link>
    </div>
  )
}
