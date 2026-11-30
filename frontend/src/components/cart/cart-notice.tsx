import { z } from 'zod'

// Messages for redirects to /cart (specs/006-frontend-shopping/data-model.md "URL state", `notice`;
// research R8). Unknown values are ignored.

const cartNoticeSchema = z.enum(['empty', 'unavailable']).optional().catch(undefined)

export type CartNoticeKind = 'empty' | 'unavailable'

const MESSAGES: Record<CartNoticeKind, string> = {
  empty: 'Your cart is empty.',
  unavailable: 'Some items in your cart need your attention before checkout.',
}

export function parseCartNotice(value: unknown): CartNoticeKind | undefined {
  return cartNoticeSchema.parse(value)
}

export function CartNotice({ notice }: Readonly<{ notice: CartNoticeKind | undefined }>) {
  if (!notice) return null
  return (
    <p role="status" className="rounded-md border bg-muted px-3 py-2 text-sm">
      {MESSAGES[notice]}
    </p>
  )
}
