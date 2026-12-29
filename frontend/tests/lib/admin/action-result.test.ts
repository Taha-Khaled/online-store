import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { CHECK_FIELDS_MESSAGE, invalidInput, toFailure } from '@/lib/admin/action-result'
import { parseId } from '@/lib/admin/id'
import { ar } from '@/i18n/dictionaries/ar'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'

const apiError = (code: string, fieldErrors: Record<string, string> = {}) => ({ code, fieldErrors })

describe('toFailure', () => {
  it("uses the action's own message for a code", () => {
    expect(toFailure(apiError('variantInUse'), { variantInUse: "Can't delete." })).toEqual({ ok: false, message: "Can't delete." })
  })

  it('puts a code message on its field when the table says so, keeping the message too', () => {
    const messages = { slugAlreadyExists: { message: 'This slug is already used.', field: 'slug' } }
    expect(toFailure(apiError('slugAlreadyExists'), messages, ['slug'])).toEqual({
      ok: false,
      message: 'This slug is already used.',
      fieldErrors: { slug: 'This slug is already used.' },
    })
  })

  it('falls back to the shared friendly message, and to the generic one for unknown codes', () => {
    expect(toFailure(apiError('imageConflict'), {})).toEqual({ ok: false, message: 'Please try again.' })
    expect(toFailure(apiError('somethingNew'), {})).toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
  })

  it('takes the shared messages in the language it is given', () => {
    expect(toFailure(apiError('imageConflict'), {}, [], ar.errors)).toEqual({ ok: false, message: ar.errors.imageConflict })
    expect(toFailure(apiError('somethingNew'), {}, [], ar.errors)).toEqual({ ok: false, message: ar.errors.generic })
  })

  it("keeps the API's field errors only for the form's own fields", () => {
    const error = apiError('validationFailed', { slug: "The slug 'filters' is reserved.", other: 'x' })
    expect(toFailure(error, {}, ['name', 'slug'])).toEqual({
      ok: false,
      message: 'Please check the highlighted fields.',
      fieldErrors: { slug: "The slug 'filters' is reserved." },
    })
  })

  it('leaves out field errors when the form names no fields', () => {
    expect(toFailure(apiError('validationFailed', { slug: 'x' }), {})).toEqual({ ok: false, message: 'Please check the highlighted fields.' })
  })
})

describe('invalidInput', () => {
  it("returns the schema's first message per field", () => {
    const result = z.object({ name: z.string().min(2, 'Too short.'), price: z.number() }).safeParse({ name: 'a', price: 'x' })
    expect(result.success).toBe(false)
    expect(invalidInput(result.error!)).toEqual({
      ok: false,
      message: CHECK_FIELDS_MESSAGE,
      fieldErrors: { name: 'Too short.', price: expect.any(String) },
    })
  })

  it('gives the summary in the language it is given', () => {
    const result = z.object({ name: z.string().min(2, 'قصير.') }).safeParse({ name: 'a' })
    expect(invalidInput(result.error!, ar.errors)).toEqual({ ok: false, message: ar.errors.validationFailed, fieldErrors: { name: 'قصير.' } })
  })
})

describe('parseId (same rule as 006 order ids)', () => {
  it.each([
    ['1', 1],
    ['2147483647', 2_147_483_647],
  ])('accepts %s', (value, id) => {
    expect(parseId(value)).toBe(id)
  })

  it.each(['0', '01', '-1', 'abc', '1.5', '2147483648'])('refuses %j', (value) => {
    expect(parseId(value)).toBeNull()
  })
})
