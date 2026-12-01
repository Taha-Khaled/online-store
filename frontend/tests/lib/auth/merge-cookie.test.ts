import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  decodeMergeResult,
  encodeMergeResult,
  MAX_ENCODED_LENGTH,
  MERGE_COOKIE,
  mergeCookie,
  type MergeOutcome,
} from '@/lib/auth/merge-cookie'

const outcome: MergeOutcome = {
  id: 'abc123',
  ok: true,
  adjustments: [
    { name: 'Classic Cotton T-Shirt', reason: 'outOfStock', quantity: 0 },
    { name: null, reason: 'variantNotFound', quantity: 0 },
    { name: 'Basic Ribbed Top', reason: 'quantityReduced', quantity: 1 },
  ],
  more: 0,
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('merge cookie codec', () => {
  it('round-trips an outcome', () => {
    expect(decodeMergeResult(encodeMergeResult(outcome))).toEqual(outcome)
  })

  it('round-trips names with characters that need encoding', () => {
    const named = { ...outcome, adjustments: [{ name: 'Tee; "quoted" & 50% off', reason: 'cartFull' as const, quantity: 0 }] }
    const value = encodeMergeResult(named)
    expect(value).not.toMatch(/[;" ]/)
    expect(decodeMergeResult(value)).toEqual(named)
  })

  it.each([
    ['nothing', undefined],
    ['an empty value', ''],
    ['text that is not JSON', 'not%20json'],
    ['a broken escape', '%E0%A4%A'],
    ['another shape', encodeURIComponent(JSON.stringify({ hello: 'world' }))],
    ['an unknown reason', encodeURIComponent(JSON.stringify({ ...outcome, adjustments: [{ name: 'x', reason: 'stolen', quantity: 0 }] }))],
    ['a quantity above 5', encodeURIComponent(JSON.stringify({ ...outcome, adjustments: [{ name: 'x', reason: 'cartFull', quantity: 9 }] }))],
  ])('reads %s as no outcome', (_, value) => {
    expect(decodeMergeResult(value)).toBeNull()
  })

  it('keeps the cookie small by moving trailing entries into "more"', () => {
    const long: MergeOutcome = {
      id: 'abc123',
      ok: true,
      adjustments: Array.from({ length: 30 }, (_, i) => ({ name: `${'Very long product name '.repeat(8)}${i}`, reason: 'outOfStock' as const, quantity: 0 })),
      more: 0,
    }
    const value = encodeMergeResult(long)
    expect(value.length).toBeLessThanOrEqual(MAX_ENCODED_LENGTH)
    const decoded = decodeMergeResult(value)!
    expect(decoded.adjustments.length + decoded.more).toBe(30)
    expect(decoded.more).toBeGreaterThan(0)
    expect(decoded.adjustments[0]).toEqual(long.adjustments[0])
  })

  it('carries no token-like data, only the outcome fields', () => {
    const decoded = JSON.parse(decodeURIComponent(encodeMergeResult(outcome)))
    expect(Object.keys(decoded).sort()).toEqual(['adjustments', 'id', 'more', 'ok'])
  })
})

describe('mergeCookie', () => {
  it('is a 60-second, site-wide, Lax cookie the page can read and delete', () => {
    expect(mergeCookie(outcome)).toEqual({
      name: MERGE_COOKIE,
      value: encodeMergeResult(outcome),
      httpOnly: false,
      sameSite: 'lax',
      secure: false,
      path: '/',
      maxAge: 60,
    })
  })

  it('is Secure in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    expect(mergeCookie(outcome).secure).toBe(true)
  })
})
