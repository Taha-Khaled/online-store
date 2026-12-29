'use client'

import { ShoppingBag } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/client'

/** The header's link to /cart with the number of units, when it is known (spec FR-007). */
export function CartLink({ count }: Readonly<{ count: number | null }>) {
  const { t, plural, number } = useI18n()
  const label = count === null ? t.header.cart : plural(t.header.cartWithCount, count)

  return (
    <Button asChild variant="ghost" size="icon-lg" className="relative">
      <Link href="/cart" aria-label={label}>
        <ShoppingBag aria-hidden="true" />
        {count !== null && count > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -end-1 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground tabular-nums"
          >
            {number(count)}
          </span>
        )}
      </Link>
    </Button>
  )
}
