'use client'

import Link from 'next/link'
import { useT } from '@/i18n/client'
import type { Dictionary } from '@/i18n/dictionaries/en'
import { interpolate } from '@/i18n/format'
import type { CartLineStatus } from '@/lib/api/types'
import type { ChangedItem } from '@/lib/orders/actions'

function statusText(status: CartLineStatus, maxQuantity: number, m: Dictionary['checkout']): string {
  if (status === 'unavailable') return m.noLongerAvailable
  if (status === 'outOfStock' || maxQuantity === 0) return m.outOfStock
  return interpolate(m.onlyAvailable, { count: maxQuantity })
}

/**
 * What changed in the cart since the customer opened checkout (409 `cartChanged`, spec AC 7): nothing
 * was ordered and nothing charged; they fix the cart and try again.
 */
export function ChangedItems({ items }: Readonly<{ items: readonly ChangedItem[] }>) {
  const { checkout: m } = useT()
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
      <p className="font-medium">{m.notPlaced}</p>
      {items.length > 0 && (
        <ul className="list-disc ps-5">
          {items.map((item, index) => {
            const details = [item.colorName, item.sizeName].filter(Boolean).join(' / ')
            return (
              // Items have no id of their own; the list never changes while it is shown.
              <li key={index}>
                <bdi>{item.name}</bdi>
                {details && (
                  <>
                    {' ('}
                    <bdi>{details}</bdi>
                    {')'}
                  </>
                )}{' '}
                — {statusText(item.status, item.maxQuantity, m)}
              </li>
            )
          })}
        </ul>
      )}
      <Link href="/cart" className="font-medium underline underline-offset-4">
        {m.reviewCart}
      </Link>
    </div>
  )
}
