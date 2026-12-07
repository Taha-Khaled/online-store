import { describe, expect, it } from 'vitest'
import { isUrlId, parseId } from '@/lib/admin/id'

describe('admin ids', () => {
  it('reads an id from the address', () => {
    expect(parseId('12')).toBe(12)
    expect(parseId('012')).toBeNull()
  })

  it.each([1, 2_147_483_647])('accepts %s as an id', (id) => {
    expect(isUrlId(id)).toBe(true)
  })

  it.each([0, -1, 1.5, 2_147_483_648, Number.NaN, Number.POSITIVE_INFINITY, 1e21])('refuses %s as an id', (id) => {
    expect(isUrlId(id)).toBe(false)
  })
})
