import { describe, expect, it } from 'vitest'
import {
  availableSizes,
  initialSelection,
  maxQuantity,
  selectColor,
  selectSize,
  setQuantity,
  type VariantSelection,
} from '@/lib/catalog/variant-selection'
import { classicTShirt, productDetails } from '../../fixtures/catalog'

const color = (name: string) => classicTShirt.colors.find((c) => c.name === name)!.id
const size = (name: string) => classicTShirt.sizes.find((s) => s.name === name)!.id
const sizeNames = (ids: number[]) => ids.map((id) => classicTShirt.sizes.find((s) => s.id === id)!.name)

const BLACK = color('Black')
const WHITE = color('White')
const NAVY = color('Navy')

function choose(colorName: string, sizeName?: string, quantity = 1): VariantSelection {
  let selection = selectColor(classicTShirt, initialSelection(classicTShirt), color(colorName))
  if (sizeName) selection = selectSize(classicTShirt, selection, size(sizeName))
  return setQuantity(classicTShirt, selection, quantity)
}

describe('initialSelection', () => {
  it('starts on the color of the first in-stock variant, with no size and quantity 1', () => {
    expect(initialSelection(classicTShirt)).toEqual({ colorId: BLACK, sizeId: null, quantity: 1 })
  })

  it('falls back to the first color when nothing is in stock', () => {
    const soldOut = { ...classicTShirt, variants: classicTShirt.variants.map((v) => ({ ...v, inStock: false, maxQuantity: 0 })) }
    expect(initialSelection(soldOut).colorId).toBe(BLACK)
    const navyFirst = { ...soldOut, colors: [soldOut.colors[2], ...soldOut.colors.slice(0, 2)] }
    expect(initialSelection(navyFirst).colorId).toBe(NAVY)
  })

  it('has no color when the product has none', () => {
    expect(initialSelection({ colors: [], sizes: [], variants: [] })).toEqual({ colorId: null, sizeId: null, quantity: 1 })
  })
})

describe('availableSizes', () => {
  it('disables L for White only (AC5)', () => {
    expect(sizeNames(availableSizes(classicTShirt, WHITE))).toEqual(['S', 'M', 'XL'])
    expect(sizeNames(availableSizes(classicTShirt, BLACK))).toEqual(['S', 'M', 'L', 'XL'])
  })

  it('is empty when every size of the color is out of stock', () => {
    const product = productDetails('everyday-white-sneakers')!
    const soldOut = { ...product, variants: product.variants.map((v) => ({ ...v, inStock: false, maxQuantity: 0 })) }
    expect(availableSizes(soldOut, soldOut.colors[0].id)).toEqual([])
  })
})

describe('selectSize', () => {
  it('chooses an in-stock size', () => {
    expect(choose('Black', 'M')).toMatchObject({ colorId: BLACK, sizeId: size('M') })
  })

  it('refuses an out-of-stock size and keeps the selection', () => {
    const before = choose('White', 'S')
    expect(selectSize(classicTShirt, before, size('L'))).toBe(before)
  })

  it('refuses a size that has no variant in the color', () => {
    const before = choose('Black')
    expect(selectSize(classicTShirt, before, 999)).toBe(before)
  })

  it('lowers the quantity to the new size maximum', () => {
    const fourOfS = choose('Black', 'S', 4)
    expect(fourOfS.quantity).toBe(4)
    expect(selectSize(classicTShirt, fourOfS, size('M')).quantity).toBe(1)
  })
})

describe('maxQuantity and setQuantity', () => {
  it('caps Black/M at 1 (AC5)', () => {
    const blackM = choose('Black', 'M')
    expect(maxQuantity(classicTShirt, blackM)).toBe(1)
    expect(setQuantity(classicTShirt, blackM, 2).quantity).toBe(1)
  })

  it('allows up to 5 for a well-stocked variant', () => {
    const blackS = choose('Black', 'S')
    expect(maxQuantity(classicTShirt, blackS)).toBe(5)
    expect(setQuantity(classicTShirt, blackS, 5).quantity).toBe(5)
    expect(setQuantity(classicTShirt, blackS, 9).quantity).toBe(5)
  })

  it('allows only 1 while no size is chosen', () => {
    const noSize = choose('Black')
    expect(maxQuantity(classicTShirt, noSize)).toBe(1)
    expect(setQuantity(classicTShirt, noSize, 3).quantity).toBe(1)
  })

  it('never goes below 1 and ignores fractions and non-numbers', () => {
    const blackS = choose('Black', 'S')
    expect(setQuantity(classicTShirt, blackS, 0).quantity).toBe(1)
    expect(setQuantity(classicTShirt, blackS, -3).quantity).toBe(1)
    expect(setQuantity(classicTShirt, blackS, 2.7).quantity).toBe(2)
    expect(setQuantity(classicTShirt, blackS, Number.NaN).quantity).toBe(1)
  })

  it('treats a missing variant as maximum 1', () => {
    expect(maxQuantity(classicTShirt, { colorId: BLACK, sizeId: 999, quantity: 1 })).toBe(1)
  })
})

describe('selectColor', () => {
  it('clears a size that is out of stock in the new color', () => {
    const blackL = choose('Black', 'L')
    expect(selectColor(classicTShirt, blackL, WHITE)).toEqual({ colorId: WHITE, sizeId: null, quantity: 1 })
  })

  it('keeps a size that is still in stock and lowers the quantity to the new maximum', () => {
    const navyM = choose('Navy', 'M', 3)
    expect(navyM.quantity).toBe(3)
    expect(selectColor(classicTShirt, navyM, BLACK)).toEqual({ colorId: BLACK, sizeId: size('M'), quantity: 1 })
  })

  it('keeps the quantity when the new color allows it', () => {
    const blackS = choose('Black', 'S', 3)
    expect(selectColor(classicTShirt, blackS, WHITE)).toEqual({ colorId: WHITE, sizeId: size('S'), quantity: 3 })
  })
})
