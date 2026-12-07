import { describe, expect, it } from 'vitest'
import { newVariantSchema, stockEditSchema } from '@/lib/admin/variants/schema'
import { zodFieldErrors } from '@/lib/validation/field-errors'

const errors = (result: { success: boolean; error?: Parameters<typeof zodFieldErrors>[0] }) =>
  result.success ? {} : zodFieldErrors(result.error!)

describe('newVariantSchema (data-model.md "Form models" New variant)', () => {
  it('accepts a color, a size and a stock from 0 to 10,000', () => {
    expect(errors(newVariantSchema.safeParse({ colorId: 1, sizeId: 3, stock: 0 }))).toEqual({})
    expect(errors(newVariantSchema.safeParse({ colorId: 1, sizeId: 3, stock: 10_000 }))).toEqual({})
  })

  it('asks for a color and a size', () => {
    expect(errors(newVariantSchema.safeParse({ colorId: Number.NaN, sizeId: undefined, stock: 1 }))).toEqual({
      colorId: 'Choose a color.',
      sizeId: 'Choose a size.',
    })
  })

  it.each([
    [-1, 'Stock must be between 0 and 10,000.'],
    [10_001, 'Stock must be between 0 and 10,000.'],
    [1.5, 'Stock must be a whole number.'],
    [Number.NaN, 'Enter the stock.'],
  ])('refuses the stock %s', (stock, message) => {
    expect(errors(newVariantSchema.safeParse({ colorId: 1, sizeId: 3, stock }))).toEqual({ stock: message })
  })
})

describe('stockEditSchema (data-model.md "Form models" Stock edit)', () => {
  it('needs a variant id, a stock and the loaded version', () => {
    expect(errors(stockEditSchema.safeParse({ variantId: 11, stock: 5, version: 'v1' }))).toEqual({})
    expect(Object.keys(errors(stockEditSchema.safeParse({ variantId: 0, stock: 5, version: '' })))).toEqual(['variantId', 'version'])
  })
})
