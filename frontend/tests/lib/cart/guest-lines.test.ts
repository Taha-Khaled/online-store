import { describe, expect, it } from 'vitest'
import {
  addGuestLine,
  type GuestLine,
  guestLinesSchema,
  normalizeGuestLines,
  parseStoredGuestCart,
  removeGuestLine,
  serializeGuestCart,
  setGuestQuantity,
} from '@/lib/cart/guest-lines'

const line = (variantId: number, quantity = 1, slug = 'basic-ribbed-top'): GuestLine => ({ variantId, slug, quantity })

const manyLines = (count: number) => Array.from({ length: count }, (_, i) => line(i + 1))

describe('normalizeGuestLines', () => {
  it('keeps valid lines', () => {
    expect(normalizeGuestLines({ lines: [line(902, 2)] })).toEqual([line(902, 2)])
  })

  it.each([null, undefined, 42, 'text', [], {}, { lines: 'x' }, { lines: null }])('treats %j as an empty cart', (stored) => {
    expect(normalizeGuestLines(stored)).toEqual([])
  })

  it.each([
    ['a zero id', { variantId: 0, slug: 'a', quantity: 1 }],
    ['a fractional id', { variantId: 1.5, slug: 'a', quantity: 1 }],
    ['an id above int32', { variantId: 2_147_483_648, slug: 'a', quantity: 1 }],
    ['a string id', { variantId: '5', slug: 'a', quantity: 1 }],
    ['an uppercase slug', { variantId: 1, slug: 'Basic-Top', quantity: 1 }],
    ['a slug with a slash', { variantId: 1, slug: '../admin', quantity: 1 }],
    ['an empty slug', { variantId: 1, slug: '', quantity: 1 }],
    ['a slug over 200 characters', { variantId: 1, slug: 'a'.repeat(201), quantity: 1 }],
    ['quantity 0', { variantId: 1, slug: 'a', quantity: 0 }],
    ['quantity 6', { variantId: 1, slug: 'a', quantity: 6 }],
    ['a missing quantity', { variantId: 1, slug: 'a' }],
    ['a non-object', 'line'],
  ])('drops an entry with %s', (_, entry) => {
    expect(normalizeGuestLines({ lines: [entry, line(902)] })).toEqual([line(902)])
  })

  it('combines duplicate variants, capped at 5, keeping the first slug', () => {
    const stored = { lines: [line(902, 3, 'first'), line(7), line(902, 4, 'second')] }
    expect(normalizeGuestLines(stored)).toEqual([line(902, 5, 'first'), line(7)])
  })

  it('keeps the first 30 lines', () => {
    const lines = normalizeGuestLines({ lines: manyLines(40) })
    expect(lines).toHaveLength(30)
    expect(lines.at(-1)?.variantId).toBe(30)
  })
})

describe('parseStoredGuestCart and serializeGuestCart', () => {
  it('round-trips the stored format', () => {
    const text = serializeGuestCart([line(902, 2)])
    expect(JSON.parse(text)).toEqual({ lines: [line(902, 2)] })
    expect(parseStoredGuestCart(text)).toEqual([line(902, 2)])
  })

  it.each([null, '', 'not json', '{"lines":'])('reads %j as an empty cart', (text) => {
    expect(parseStoredGuestCart(text)).toEqual([])
  })
})

describe('guestLinesSchema', () => {
  it('accepts up to 30 distinct lines', () => {
    expect(guestLinesSchema.safeParse(manyLines(30)).success).toBe(true)
  })

  it('refuses more than 30 lines, duplicates and invalid entries', () => {
    expect(guestLinesSchema.safeParse(manyLines(31)).success).toBe(false)
    expect(guestLinesSchema.safeParse([line(1), line(1)]).success).toBe(false)
    expect(guestLinesSchema.safeParse([{ ...line(1), quantity: 6 }]).success).toBe(false)
    expect(guestLinesSchema.safeParse('lines').success).toBe(false)
  })
})

describe('addGuestLine', () => {
  it('adds a new line (AC 1: White/S ×2)', () => {
    const { lines, result } = addGuestLine([], line(902, 2), 5)
    expect(lines).toEqual([line(902, 2)])
    expect(result).toEqual({ kind: 'added', quantity: 2, limit: 5 })
  })

  it('adds up quantities of the same variant', () => {
    const { lines, result } = addGuestLine([line(902, 2), line(7)], line(902, 2), 5)
    expect(lines).toEqual([line(902, 4), line(7)])
    expect(result.kind).toBe('added')
  })

  it('caps at 5 when more could be bought', () => {
    const { lines, result } = addGuestLine([line(902, 4)], line(902, 3), 5)
    expect(lines).toEqual([line(902, 5)])
    expect(result).toEqual({ kind: 'capped', quantity: 5, limit: 5 })
  })

  it("caps at the variant's maxQuantity", () => {
    const { lines, result } = addGuestLine([], line(102, 3), 2)
    expect(lines).toEqual([line(102, 2)])
    expect(result).toEqual({ kind: 'capped', quantity: 2, limit: 2 })
  })

  it('AC 3: Black/M (max 1) added twice stays at 1 and reports the limit', () => {
    const first = addGuestLine([], line(102), 1)
    expect(first.result.kind).toBe('added')
    const second = addGuestLine(first.lines, line(102), 1)
    expect(second.lines).toEqual([line(102, 1)])
    expect(second.result).toEqual({ kind: 'atLimit', quantity: 1, limit: 1 })
  })

  it('reports atLimit for an out-of-stock variant', () => {
    expect(addGuestLine([], line(107), 0).result).toEqual({ kind: 'atLimit', quantity: 0, limit: 0 })
  })

  it('refuses a 31st different variant but still adds to an existing line', () => {
    const full = manyLines(30)
    const refused = addGuestLine(full, line(999), 5)
    expect(refused.result).toEqual({ kind: 'cartFull', quantity: 0, limit: 5 })
    expect(refused.lines).toEqual(full)
    expect(addGuestLine(full, line(1), 5).result.kind).toBe('added')
  })

  it('never changes the lines it is given', () => {
    const lines = [line(902, 1)]
    addGuestLine(lines, line(902, 1), 5)
    expect(lines).toEqual([line(902, 1)])
  })
})

describe('setGuestQuantity and removeGuestLine', () => {
  it('sets a quantity within 1–5', () => {
    expect(setGuestQuantity([line(902, 1)], 902, 3)).toEqual([line(902, 3)])
    expect(setGuestQuantity([line(902, 1)], 902, 9)).toEqual([line(902, 5)])
    expect(setGuestQuantity([line(902, 3)], 902, 0)).toEqual([line(902, 1)])
    expect(setGuestQuantity([line(902, 3)], 902, 2.7)).toEqual([line(902, 2)])
  })

  it('ignores an unknown variant', () => {
    expect(setGuestQuantity([line(902, 1)], 7, 3)).toEqual([line(902, 1)])
    expect(removeGuestLine([line(902, 1)], 7)).toEqual([line(902, 1)])
  })

  it('removes a line', () => {
    expect(removeGuestLine([line(902), line(7)], 902)).toEqual([line(7)])
  })
})
