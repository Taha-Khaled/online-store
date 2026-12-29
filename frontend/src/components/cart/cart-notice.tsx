import { z } from 'zod'
import type { Dictionary } from '@/i18n/dictionaries/en'

// Messages for redirects to /cart (specs/006-frontend-shopping/data-model.md "URL state", `notice`;
// research R8). Unknown values are ignored. The page passes the messages in the visitor's language.

const cartNoticeSchema = z.enum(['empty', 'unavailable']).optional().catch(undefined)

export type CartNoticeKind = 'empty' | 'unavailable'

export type CartNoticeMessages = Pick<Dictionary['cart'], 'noticeEmpty' | 'noticeUnavailable'>

export function parseCartNotice(value: unknown): CartNoticeKind | undefined {
  return cartNoticeSchema.parse(value)
}

interface CartNoticeProps {
  notice: CartNoticeKind | undefined
  messages: CartNoticeMessages
}

export function CartNotice({ notice, messages }: Readonly<CartNoticeProps>) {
  if (!notice) return null
  return (
    <p role="status" className="rounded-md border bg-muted px-3 py-2 text-sm">
      {notice === 'empty' ? messages.noticeEmpty : messages.noticeUnavailable}
    </p>
  )
}
