import { describe, expect, it } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { apiFailure } from '@/lib/admin/api-failure'
import { ApiError } from '@/lib/api/errors'
import { redirectTarget } from '../../helpers/redirect'

describe('apiFailure', () => {
  it("maps an API error with the action's messages and fields", () => {
    const error = new ApiError({ status: 409, code: 'variantInUse', message: 'In use.', fieldErrors: { stock: 'Too many.' } })
    expect(apiFailure(error, '/admin/products/1', { variantInUse: 'Ordered.' }, ['stock'])).toEqual({
      ok: false,
      message: 'Ordered.',
      fieldErrors: { stock: 'Too many.' },
    })
  })

  it('passes the language of the shared messages on to the mapping', () => {
    const error = new ApiError({ status: 409, code: 'imageConflict', message: 'Conflict.' })
    expect(apiFailure(error, '/admin/products/1', {}, [], ar.errors)).toEqual({ ok: false, message: ar.errors.imageConflict })
  })

  it('ends the session on a 401 and comes back to the page', async () => {
    const error = new ApiError({ status: 401, code: 'unauthorized', message: 'No.' })
    await expect(redirectTarget(Promise.resolve().then(() => apiFailure(error, '/admin/products/1', {})))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2F1',
    )
  })

  it('rethrows anything that is not an API error', () => {
    const bug = new TypeError('boom')
    expect(() => apiFailure(bug, '/admin', {})).toThrow(bug)
  })
})
