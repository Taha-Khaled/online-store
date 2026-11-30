import { ShoppingBag } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

function cartLabel(count: number | null): string {
  if (count === null) return 'Cart'
  return `Cart, ${count} ${count === 1 ? 'item' : 'items'}`
}

/** The header's link to /cart with the number of units, when it is known (spec FR-007). */
export function CartLink({ count }: Readonly<{ count: number | null }>) {
  return (
    <Button asChild variant="ghost" size="icon-lg" className="relative">
      <Link href="/cart" aria-label={cartLabel(count)}>
        <ShoppingBag aria-hidden="true" />
        {count !== null && count > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground tabular-nums"
          >
            {count}
          </span>
        )}
      </Link>
    </Button>
  )
}
