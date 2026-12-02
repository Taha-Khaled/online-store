import Link from 'next/link'
import { Button } from '@/components/ui/button'

/** An empty cart, with a way back to the products (spec FR-017). */
export function EmptyCart() {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border p-6">
      <p>There&apos;s nothing in your cart yet.</p>
      <Button asChild>
        <Link href="/products">Keep shopping</Link>
      </Button>
    </div>
  )
}
