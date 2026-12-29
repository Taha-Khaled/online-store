import { describe, expect, it } from 'vitest'
import { imageUpdateSchema } from '@/lib/admin/images/schema'
import { zodFieldErrors } from '@/lib/validation/field-errors'
import { ar } from '@/i18n/dictionaries/ar'
import { createDisplayOrderSchema, createImageUpdateSchema } from '@/lib/admin/images/schema'

const errors = (input: unknown) => {
  const result = imageUpdateSchema.safeParse(input)
  return result.success ? {} : zodFieldErrors(result.error)
}

describe('imageUpdateSchema (data-model.md "Form models" Image update)', () => {
  it('accepts making the image main, a display order from 1 to 1,000, or both', () => {
    expect(errors({ isMain: true })).toEqual({})
    expect(errors({ displayOrder: 1 })).toEqual({})
    expect(errors({ displayOrder: 1_000 })).toEqual({})
    expect(errors({ isMain: true, displayOrder: 2 })).toEqual({})
  })

  it.each([
    [0, 'Display order must be between 1 and 1,000.'],
    [1_001, 'Display order must be between 1 and 1,000.'],
    [1.5, 'Display order must be a whole number.'],
    [Number.NaN, 'Enter the display order.'],
  ])('refuses the display order %s', (displayOrder, message) => {
    expect(errors({ displayOrder })).toEqual({ displayOrder: message })
  })

  it('never unsets the main image', () => {
    expect(imageUpdateSchema.safeParse({ isMain: false }).success).toBe(false)
  })

  it('needs at least one change', () => {
    const result = imageUpdateSchema.safeParse({})
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('Choose a change to save.')
  })
})

describe('image schemas in Arabic', () => {
  const m = ar.admin.images.validation

  it('explains every rule in Arabic', () => {
    const order = createDisplayOrderSchema(m)
    expect(order.safeParse(Number.NaN).error?.issues[0].message).toBe(m.orderRequired)
    expect(order.safeParse(1.5).error?.issues[0].message).toBe(m.orderWhole)
    expect(order.safeParse(1001).error?.issues[0].message).toBe(m.orderRange)
    expect(createImageUpdateSchema(m).safeParse({}).error?.issues[0].message).toBe(m.chooseChange)
  })
})
