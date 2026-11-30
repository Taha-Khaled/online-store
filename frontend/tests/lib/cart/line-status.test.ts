import { describe, expect, it } from 'vitest'
import { isBuyable, lineStatus } from '@/lib/cart/line-status'

const base = { productFound: true, variantFound: true, maxQuantity: 5, quantity: 2 }

describe('lineStatus', () => {
  it('is available when the quantity can be bought', () => {
    expect(lineStatus(base)).toBe('available')
    expect(lineStatus({ ...base, maxQuantity: 2, quantity: 2 })).toBe('available')
  })

  it('is unavailable when the product is missing or inactive', () => {
    expect(lineStatus({ ...base, productFound: false })).toBe('unavailable')
  })

  it('is unavailable when the variant is not in the product', () => {
    expect(lineStatus({ ...base, variantFound: false })).toBe('unavailable')
  })

  it('checks availability before stock', () => {
    expect(lineStatus({ ...base, productFound: false, maxQuantity: 0 })).toBe('unavailable')
  })

  it('is out of stock when nothing can be bought', () => {
    expect(lineStatus({ ...base, maxQuantity: 0, quantity: 1 })).toBe('outOfStock')
  })

  it('is reduced when the quantity is above what can be bought', () => {
    expect(lineStatus({ ...base, maxQuantity: 1, quantity: 2 })).toBe('quantityReduced')
  })
})

describe('isBuyable', () => {
  it('is true only for available lines', () => {
    expect(isBuyable('available')).toBe(true)
    expect(isBuyable('quantityReduced')).toBe(false)
    expect(isBuyable('outOfStock')).toBe(false)
    expect(isBuyable('unavailable')).toBe(false)
  })
})
