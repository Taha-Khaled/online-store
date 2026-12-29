import { describe, expect, it } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'
import { checkoutSchema, createCheckoutSchema, toPlaceOrderInput } from '@/lib/validation/checkout-schema'

const valid = {
  shippingName: 'Demo Customer',
  shippingPhone: '+201000000002',
  city: 'Cairo',
  addressLine: '12 Tahrir Street',
  notes: '',
}

function errorFor(input: Record<string, unknown>, field: string): string | undefined {
  const result = checkoutSchema.safeParse(input)
  return result.success ? undefined : result.error.issues.find((issue) => issue.path[0] === field)?.message
}

describe('createCheckoutSchema (008 research R7)', () => {
  it('builds the English schema by default and each language once', () => {
    expect(createCheckoutSchema(en.validation)).toBe(checkoutSchema)
    expect(createCheckoutSchema(ar.validation)).toBe(createCheckoutSchema(ar.validation))
  })

  it.each([
    ['shippingName', '', 'fullNameRequired'],
    ['shippingName', 'A', 'fullNameMin'],
    ['shippingName', 'a'.repeat(101), 'fullNameMax'],
    ['shippingPhone', '', 'phoneRequired'],
    ['shippingPhone', '0100abc', 'phoneFormat'],
    ['shippingPhone', '1'.repeat(21), 'phoneMax'],
    ['city', '   ', 'cityRequired'],
    ['city', 'C', 'cityMin'],
    ['city', 'c'.repeat(101), 'cityMax'],
    ['addressLine', '', 'addressRequired'],
    ['addressLine', 'Main', 'addressMin'],
    ['addressLine', 'a'.repeat(301), 'addressMax'],
    ['notes', 'n'.repeat(501), 'notesMax'],
  ] as const)('refuses %s = %j in Arabic', (field, value, key) => {
    const result = createCheckoutSchema(ar.validation).safeParse({ ...valid, [field]: value })
    expect(result.error?.issues.find((issue) => issue.path[0] === field)?.message).toBe(ar.validation[key])
  })

  it('accepts the same valid details in Arabic', () => {
    expect(createCheckoutSchema(ar.validation).safeParse(valid).success).toBe(true)
  })
})

describe('checkoutSchema (003 FR-014)', () => {
  it('accepts valid details and trims every field', () => {
    const result = checkoutSchema.parse({ ...valid, shippingName: '  Demo Customer ', city: ' Cairo ', notes: '  Ring twice ' })
    expect(result).toEqual({ ...valid, notes: 'Ring twice' })
  })

  it.each([
    ['shippingName', '', 'Full name is required.'],
    ['shippingName', 'A', 'Full name must be at least 2 characters.'],
    ['shippingName', 'a'.repeat(101), 'Full name must be at most 100 characters.'],
    ['shippingPhone', '', 'Phone is required.'],
    ['shippingPhone', '0100abc', 'Use digits only, with an optional leading +.'],
    ['shippingPhone', '1'.repeat(21), 'Phone must be at most 20 characters.'],
    ['city', '   ', 'City is required.'],
    ['city', 'C', 'City must be at least 2 characters.'],
    ['city', 'c'.repeat(101), 'City must be at most 100 characters.'],
    ['addressLine', 'Main', 'Address must be at least 5 characters.'],
    ['addressLine', 'a'.repeat(301), 'Address must be at most 300 characters.'],
    ['notes', 'n'.repeat(501), 'Notes must be at most 500 characters.'],
  ])('refuses %s = %j', (field, value, message) => {
    expect(errorFor({ ...valid, [field]: value }, field)).toBe(message)
  })

  it.each([
    ['shippingName', 'a'.repeat(100)],
    ['city', 'Go'],
    ['addressLine', '12 St'],
    ['notes', 'n'.repeat(500)],
    ['shippingPhone', '01000000002'],
  ])('accepts %s at its limit', (field, value) => {
    expect(checkoutSchema.safeParse({ ...valid, [field]: value }).success).toBe(true)
  })
})

describe('toPlaceOrderInput', () => {
  it('leaves empty notes out of the API body', () => {
    expect(toPlaceOrderInput(valid)).toEqual({
      shippingName: 'Demo Customer',
      shippingPhone: '+201000000002',
      city: 'Cairo',
      addressLine: '12 Tahrir Street',
    })
  })

  it('keeps notes that were written', () => {
    expect(toPlaceOrderInput({ ...valid, notes: 'Call first' })).toMatchObject({ notes: 'Call first' })
  })
})
