import { z } from 'zod'

// The short-lived cookie that carries the guest cart merge's outcome across the login redirect
// (specs/006-frontend-shopping/contracts/browser-state.md "Merge flash cookie"; research R4). Pure:
// the login action writes it, a client component reads and deletes it. It holds no token, no secret
// and no personal data — only a random id, a flag, public product names and reason codes — so it is
// deliberately readable by the page's scripts (constitution III covers the JWT, not this).

export const MERGE_COOKIE = 'store_merge_result'
export const MERGE_COOKIE_MAX_AGE = 60
/** Keeps the cookie well under the browser's 4 KB limit. */
export const MAX_ENCODED_LENGTH = 3000

const adjustmentSchema = z.object({
  /** Null when the product is unknown or the variant is not in it ("An item"). */
  name: z.string().min(1).max(200).nullable(),
  reason: z.enum(['variantNotFound', 'outOfStock', 'cartFull', 'quantityReduced']),
  /** 0 when skipped; the quantity actually set when reduced. */
  quantity: z.number().int().min(0).max(5),
})

const mergeOutcomeSchema = z.object({
  id: z.string().min(1).max(64),
  ok: z.boolean(),
  adjustments: z.array(adjustmentSchema).max(30),
  /** Entries left out to keep the cookie small ("and N more items"). */
  more: z.number().int().min(0).max(30),
})

export type MergeNotice = z.infer<typeof adjustmentSchema>
export type MergeOutcome = z.infer<typeof mergeOutcomeSchema>

export interface MergeCookie {
  name: typeof MERGE_COOKIE
  value: string
  httpOnly: false
  sameSite: 'lax'
  secure: boolean
  path: '/'
  maxAge: number
}

/**
 * The cookie value to hand to Next.js: plain JSON, because Next.js URL-encodes every cookie value it
 * writes. Trailing adjustments move into `more` until the encoded value — what the browser stores —
 * fits.
 */
export function serializeMergeResult(outcome: MergeOutcome): string {
  let current = outcome
  let json = JSON.stringify(current)
  while (encodeURIComponent(json).length > MAX_ENCODED_LENGTH && current.adjustments.length > 0) {
    current = { ...current, adjustments: current.adjustments.slice(0, -1), more: current.more + 1 }
    json = JSON.stringify(current)
  }
  return json
}

/**
 * The outcome in the cookie as the browser sees it (`document.cookie`, URL-encoded once), or null
 * when it is missing or not what this site writes.
 */
export function decodeMergeResult(value: string | undefined): MergeOutcome | null {
  if (!value) return null
  try {
    const parsed = mergeOutcomeSchema.safeParse(JSON.parse(decodeURIComponent(value)))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function mergeCookie(outcome: MergeOutcome): MergeCookie {
  return {
    name: MERGE_COOKIE,
    value: serializeMergeResult(outcome),
    httpOnly: false,
    sameSite: 'lax',
    // Same rule as the session cookies: Secure over HTTPS (production) only.
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MERGE_COOKIE_MAX_AGE,
  }
}
