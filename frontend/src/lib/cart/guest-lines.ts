import { z } from 'zod'

// The visitor's cart lines and their rules (specs/006-frontend-shopping/data-model.md "Guest cart";
// research R1). Pure: used by the browser store and, for validation, by Server Actions. The lines are
// never trusted for prices or availability; the server resolves them.

export const MAX_GUEST_LINES = 30
export const MAX_PER_VARIANT = 5
const MAX_ID = 2_147_483_647
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const guestLineSchema = z.object({
  variantId: z.number().int().min(1).max(MAX_ID),
  slug: z.string().min(1).max(200).regex(SLUG_PATTERN),
  quantity: z.number().int().min(1).max(MAX_PER_VARIANT),
})

export type GuestLine = z.infer<typeof guestLineSchema>

/** Guest lines sent to the server: at most 30, one per variant (anything else is refused). */
export const guestLinesSchema = z
  .array(guestLineSchema)
  .max(MAX_GUEST_LINES)
  .refine((lines) => new Set(lines.map((l) => l.variantId)).size === lines.length, 'Each variant may appear once.')

function storedEntries(stored: unknown): unknown[] {
  if (typeof stored !== 'object' || stored === null) return []
  const lines = (stored as { lines?: unknown }).lines
  return Array.isArray(lines) ? lines : []
}

/**
 * Cleans a stored guest cart (`{ lines: [...] }`): invalid entries dropped, duplicate variants
 * combined (capped at 5), cut to the first 30 lines. Anything that is not that shape is an empty cart.
 */
export function normalizeGuestLines(stored: unknown): GuestLine[] {
  const lines: GuestLine[] = []
  for (const entry of storedEntries(stored)) {
    const parsed = guestLineSchema.safeParse(entry)
    if (!parsed.success) continue
    const existing = lines.find((l) => l.variantId === parsed.data.variantId)
    if (existing) existing.quantity = Math.min(existing.quantity + parsed.data.quantity, MAX_PER_VARIANT)
    else if (lines.length < MAX_GUEST_LINES) lines.push({ ...parsed.data })
  }
  return lines
}

/** The stored text (or null) as clean lines; text that is not JSON is an empty cart. */
export function parseStoredGuestCart(text: string | null): GuestLine[] {
  if (!text) return []
  try {
    return normalizeGuestLines(JSON.parse(text))
  } catch {
    return []
  }
}

export function serializeGuestCart(lines: readonly GuestLine[]): string {
  return JSON.stringify({ lines })
}

export type AddResultKind = 'added' | 'capped' | 'atLimit' | 'cartFull'

export interface AddResult {
  kind: AddResultKind
  /** The line's quantity after the add (0 when the cart was full). */
  quantity: number
  /** The most that can be in the cart for this variant: min(maxQuantity, 5). */
  limit: number
}

/**
 * Adds to the cart: quantities add up, capped at the variant's `maxQuantity` and at 5; a 31st
 * different variant is refused (spec FR-005).
 */
export function addGuestLine(
  lines: readonly GuestLine[],
  entry: GuestLine,
  maxQuantity: number,
): { lines: GuestLine[]; result: AddResult } {
  const limit = Math.max(0, Math.min(maxQuantity, MAX_PER_VARIANT))
  const existing = lines.find((l) => l.variantId === entry.variantId)
  const current = existing?.quantity ?? 0

  if (current >= limit) return { lines: [...lines], result: { kind: 'atLimit', quantity: current, limit } }
  if (!existing && lines.length >= MAX_GUEST_LINES) {
    return { lines: [...lines], result: { kind: 'cartFull', quantity: 0, limit } }
  }

  const wanted = current + entry.quantity
  const quantity = Math.min(wanted, limit)
  const kind: AddResultKind = wanted > limit ? 'capped' : 'added'
  const next = existing
    ? lines.map((l) => (l.variantId === entry.variantId ? { ...l, quantity } : l))
    : [...lines, { ...entry, quantity }]
  return { lines: next, result: { kind, quantity, limit } }
}

/** Sets a line's quantity (a whole number 1–5); unknown variants leave the cart unchanged. */
export function setGuestQuantity(lines: readonly GuestLine[], variantId: number, quantity: number): GuestLine[] {
  const clamped = Math.min(Math.max(Math.trunc(quantity), 1), MAX_PER_VARIANT)
  return lines.map((l) => (l.variantId === variantId ? { ...l, quantity: clamped } : l))
}

export function removeGuestLine(lines: readonly GuestLine[], variantId: number): GuestLine[] {
  return lines.filter((l) => l.variantId !== variantId)
}
