import { describe, expect, it } from 'vitest'
import { classicTShirt, filterOptions, productSummaries } from './catalog'

describe('seed-like catalog fixture', () => {
  it('matches the 001 seed counts', () => {
    expect(productSummaries).toHaveLength(18)
    expect(productSummaries.filter((p) => p.isFeatured)).toHaveLength(6)
  })

  it('has the classic t-shirt special stock: White/L out, Black/M max 1', () => {
    const color = (name: string) => classicTShirt.colors.find((c) => c.name === name)!.id
    const size = (name: string) => classicTShirt.sizes.find((s) => s.name === name)!.id
    const variant = (c: string, s: string) =>
      classicTShirt.variants.find((v) => v.colorId === color(c) && v.sizeId === size(s))!
    expect(classicTShirt.colors).toHaveLength(3)
    expect(variant('White', 'L')).toMatchObject({ inStock: false, maxQuantity: 0 })
    expect(variant('Black', 'M')).toMatchObject({ inStock: true, maxQuantity: 1 })
  })

  it('scopes filter options to a category', () => {
    expect(filterOptions('shoes').sizes.map((s) => s.name)).toEqual(['38', '39', '40', '41', '42', '43', '44', '45'])
    expect(filterOptions('shoes')).toMatchObject({ minPrice: 400, maxPrice: 2200 })
  })
})
