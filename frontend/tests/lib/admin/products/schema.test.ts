import { describe, expect, it } from 'vitest'
import {
  NAME_NEEDS_LETTER_MESSAGE,
  productSchema,
  SLUG_FORM_MESSAGE,
  SLUG_RESERVED_MESSAGE,
  toSaveProductInput,
} from '@/lib/admin/products/schema'
import { zodFieldErrors } from '@/lib/validation/field-errors'
import { ar } from '@/i18n/dictionaries/ar'
import { createProductSchema } from '@/lib/admin/products/schema'

const valid = {
  name: ' Test Hoodie ',
  slug: '',
  description: ' Warm. ',
  price: 450.5,
  categoryId: 4,
  isFeatured: false,
}

const errorsFor = (change: Partial<Record<keyof typeof valid, unknown>>) => {
  const result = productSchema.safeParse({ ...valid, ...change })
  return result.success ? {} : zodFieldErrors(result.error)
}

describe('productSchema (data-model.md "Form models" Product)', () => {
  it('accepts valid details and trims the text', () => {
    expect(productSchema.parse(valid)).toEqual({ ...valid, name: 'Test Hoodie', description: 'Warm.' })
  })

  it.each([
    [{ name: '  ' }, 'Name is required.'],
    [{ name: 'A' }, 'Name must be at least 2 characters.'],
    [{ name: 'x'.repeat(201) }, 'Name must be at most 200 characters.'],
    [{ name: '!!!' }, NAME_NEEDS_LETTER_MESSAGE],
  ])('checks the name: %o', (change, message) => {
    expect(errorsFor(change)).toEqual({ name: message })
  })

  it('accepts a 200-character name', () => {
    expect(errorsFor({ name: 'x'.repeat(200) })).toEqual({})
  })

  it.each([
    [{ slug: 'Test Hoodie' }, SLUG_FORM_MESSAGE],
    [{ slug: 'test--hoodie' }, SLUG_FORM_MESSAGE],
    [{ slug: '-test' }, SLUG_FORM_MESSAGE],
    [{ slug: 'a'.repeat(201) }, 'Slug must be at most 200 characters.'],
    [{ slug: ' filters ' }, SLUG_RESERVED_MESSAGE],
  ])('checks a typed slug: %o', (change, message) => {
    expect(errorsFor(change)).toEqual({ slug: message })
  })

  it('accepts an empty slug and a valid one', () => {
    expect(errorsFor({ slug: '   ' })).toEqual({})
    expect(errorsFor({ slug: 'test-hoodie-2' })).toEqual({})
  })

  it('limits the description to 2000 characters, empty allowed', () => {
    expect(errorsFor({ description: '' })).toEqual({})
    expect(errorsFor({ description: 'x'.repeat(2000) })).toEqual({})
    expect(errorsFor({ description: 'x'.repeat(2001) })).toEqual({ description: 'Description must be at most 2000 characters.' })
  })

  it.each([
    [0, 'Price must be more than 0.'],
    [-5, 'Price must be more than 0.'],
    [1_000_000.01, 'Price must be at most 1,000,000.'],
    [19.999, 'Price can have at most 2 decimals.'],
    [Number.NaN, 'Enter a price.'],
    ['450', 'Enter a price.'],
  ])('checks the price %s', (price, message) => {
    expect(errorsFor({ price })).toEqual({ price: message })
  })

  it.each([0.01, 19.9, 19.99, 1_000_000])('accepts the price %s', (price) => {
    expect(errorsFor({ price })).toEqual({})
  })

  it.each([Number.NaN, 0, 1.5])('asks for a category instead of %s', (categoryId) => {
    expect(errorsFor({ categoryId })).toHaveProperty('categoryId')
  })

  it('needs the featured flag as a boolean', () => {
    expect(errorsFor({ isFeatured: 'yes' })).toHaveProperty('isFeatured')
  })
})

describe('toSaveProductInput', () => {
  it('sends an empty slug as null (generated on create, kept on edit)', () => {
    expect(toSaveProductInput(productSchema.parse(valid))).toEqual({
      name: 'Test Hoodie',
      slug: null,
      description: 'Warm.',
      price: 450.5,
      categoryId: 4,
      isFeatured: false,
    })
  })

  it('sends a typed slug as-is', () => {
    expect(toSaveProductInput(productSchema.parse({ ...valid, slug: ' test-hoodie ' })).slug).toBe('test-hoodie')
  })
})

describe('product schema in Arabic', () => {
  const m = ar.admin.products.validation
  const schema = createProductSchema(m)
  const valid = { name: 'Tee', slug: '', description: '', price: 10, categoryId: 4, isFeatured: false }
  const errorsOf = (input: unknown) => {
    const result = schema.safeParse(input)
    return result.success ? {} : zodFieldErrors(result.error)
  }

  it('explains every rule in Arabic', () => {
    expect(errorsOf({ ...valid, name: 'a', slug: 'Bad Slug', price: 10.555 })).toEqual({ name: m.nameMin, slug: m.slugFormat, price: m.priceDecimals })
    expect(errorsOf({ ...valid, slug: 'x'.repeat(201) })).toEqual({ slug: 'الرابط ميزيدش عن 200 حرف.' })
    expect(errorsOf({ ...valid, name: '!!', categoryId: undefined })).toEqual({ name: m.nameNeedsLetter, categoryId: m.categoryRequired })
  })

  it('is built once per dictionary', () => {
    expect(createProductSchema(m)).toBe(schema)
  })
})
