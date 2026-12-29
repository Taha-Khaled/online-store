// @vitest-environment node
import { http } from 'msw'
import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { addVariantAction, deleteVariantAction, updateStockAction } from '@/lib/admin/variants/actions'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { writeSession } from '@/lib/auth/cookies'
import { adminProduct, adminVariant } from '../../../fixtures/admin'
import { adminUser, authResponse } from '../../../fixtures/auth'
import { createCookieJar, type CookieJar } from '../../../helpers/cookie-jar'
import { redirectTarget } from '../../../helpers/redirect'
import { adminProducts, sellFromVariant, setAdminProducts } from '../../../msw/admin'
import { apiError, callCount } from '../../../msw/handlers'
import { server } from '../../../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const API = 'http://api.test'
const unauthorized = () => apiError(401, 'unauthorized', 'Authentication is required.')
const variant = (id: number) => adminProducts()[0].variants.find((v) => v.id === id)

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
  vi.mocked(revalidatePath).mockClear()
})

describe('addVariantAction', () => {
  it('adds the color and size with its stock and refreshes', async () => {
    expect(await addVariantAction({ productId: 1, colorId: 2, sizeId: 3, stock: 10 })).toEqual({ ok: true })
    expect(adminProducts()[0].variants.at(-1)).toMatchObject({ colorName: 'White', sizeName: 'M', stock: 10 })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('says when the product already has that color and size', async () => {
    expect(await addVariantAction({ productId: 1, colorId: 1, sizeId: 3, stock: 1 })).toEqual({
      ok: false,
      message: 'This product already has that color and size.',
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("puts the API's field errors on the form's fields", async () => {
    server.use(
      http.post(`${API}/api/admin/products/:id/variants`, () => apiError(400, 'validationFailed', 'Invalid.', { colorId: ['Unknown color.'] })),
    )
    expect(await addVariantAction({ productId: 1, colorId: 9, sizeId: 3, stock: 1 })).toEqual({
      ok: false,
      message: 'Please check the highlighted fields.',
      fieldErrors: { colorId: 'Unknown color.' },
    })
  })

  it('refuses invalid input without calling the API', async () => {
    expect(await addVariantAction({ productId: 1, colorId: 1, sizeId: 3, stock: -1 })).toEqual({
      ok: false,
      message: 'Please check the highlighted fields.',
      fieldErrors: { stock: 'Stock must be between 0 and 10,000.' },
    })
    expect(callCount('POST /api/admin/products/:id/variants')).toBe(0)
  })

  it('says when the product no longer exists', async () => {
    expect(await addVariantAction({ productId: 99, colorId: 1, sizeId: 3, stock: 1 })).toEqual({
      ok: false,
      message: 'This product no longer exists.',
    })
  })

  it('ends a session the API no longer accepts and comes back to the product', async () => {
    server.use(http.post(`${API}/api/admin/products/:id/variants`, unauthorized))
    await expect(redirectTarget(addVariantAction({ productId: 1, colorId: 2, sizeId: 3, stock: 1 }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2F1',
    )
  })
})

describe('updateStockAction', () => {
  it('saves the stock with the loaded version and refreshes', async () => {
    expect(await updateStockAction({ productId: 1, variantId: 11, stock: 25, version: 'v1' })).toEqual({ ok: true })
    expect(variant(11)).toMatchObject({ stock: 25, version: 'v2' })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('never overwrites a sale: returns the current stock and version instead (AC 6)', async () => {
    sellFromVariant(12, 2)
    expect(await updateStockAction({ productId: 1, variantId: 12, stock: 50, version: 'v1' })).toEqual({
      ok: false,
      message: 'Stock changed to 8 since you opened this page.',
      conflict: { currentStock: 8, version: 'v2' },
    })
    expect(variant(12)).toMatchObject({ stock: 8, version: 'v2' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('applies the number on purpose with the version from the conflict', async () => {
    sellFromVariant(12)
    const result = await updateStockAction({ productId: 1, variantId: 12, stock: 50, version: 'v1' })
    const version = result.ok ? '' : result.conflict!.version
    expect(await updateStockAction({ productId: 1, variantId: 12, stock: 50, version })).toEqual({ ok: true })
    expect(variant(12)).toMatchObject({ stock: 50 })
    expect(callCount('PUT /api/admin/variants/:id')).toBe(2)
  })

  it('uses the plain message when the API sends no current values', async () => {
    server.use(http.put(`${API}/api/admin/variants/:id`, () => apiError(409, 'stockChanged', 'Changed.')))
    expect(await updateStockAction({ productId: 1, variantId: 12, stock: 5, version: 'v1' })).toEqual({
      ok: false,
      message: 'The stock changed since you opened this page.',
    })
  })

  it('says when the variant no longer exists', async () => {
    expect(await updateStockAction({ productId: 1, variantId: 99, stock: 5, version: 'v1' })).toEqual({
      ok: false,
      message: 'This variant no longer exists.',
    })
  })

  it('refuses an invalid stock without calling the API', async () => {
    expect(await updateStockAction({ productId: 1, variantId: 11, stock: 10_001, version: 'v1' })).toMatchObject({
      ok: false,
      fieldErrors: { stock: 'Stock must be between 0 and 10,000.' },
    })
    expect(callCount('PUT /api/admin/variants/:id')).toBe(0)
  })

  it('ends a session the API no longer accepts and comes back to the product', async () => {
    server.use(http.put(`${API}/api/admin/variants/:id`, unauthorized))
    await expect(redirectTarget(updateStockAction({ productId: 3, variantId: 11, stock: 5, version: 'v1' }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2F3',
    )
  })
})

describe('deleteVariantAction', () => {
  it('deletes an unused variant (AC 7)', async () => {
    expect(await deleteVariantAction({ productId: 1, variantId: 11 })).toEqual({ ok: true })
    expect(variant(11)).toBeUndefined()
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it("explains that an ordered variant can't be deleted (AC 7)", async () => {
    expect(await deleteVariantAction({ productId: 1, variantId: 12 })).toEqual({
      ok: false,
      message: "This variant has been ordered, so it can't be deleted. Set its stock to 0 instead.",
    })
    expect(variant(12)).toBeDefined()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("says when the last variant took an active product out of the store", async () => {
    setAdminProducts([adminProduct({ variants: [adminVariant()] })])
    expect(await deleteVariantAction({ productId: 1, variantId: 11 })).toEqual({
      ok: true,
      notice: "That was the product's last variant, so the product was deactivated.",
    })
    expect(adminProducts()[0].isActive).toBe(false)
  })

  it('says nothing more when the product was already inactive', async () => {
    setAdminProducts([adminProduct({ isActive: false, variants: [adminVariant()] })])
    expect(await deleteVariantAction({ productId: 1, variantId: 11 })).toEqual({ ok: true })
  })

  it('reads the product before and after the delete', async () => {
    await deleteVariantAction({ productId: 1, variantId: 11 })
    expect(callCount('GET /api/admin/products/:id')).toBe(2)
  })

  it('asks to try again on a concurrent change', async () => {
    server.use(http.delete(`${API}/api/admin/variants/:id`, () => apiError(409, 'stockChanged', 'Changed.')))
    expect(await deleteVariantAction({ productId: 1, variantId: 11 })).toEqual({ ok: false, message: 'Please try again.' })
  })

  it('says when the product or the variant no longer exists', async () => {
    expect(await deleteVariantAction({ productId: 99, variantId: 11 })).toEqual({ ok: false, message: 'This product no longer exists.' })
    expect(await deleteVariantAction({ productId: 1, variantId: 99 })).toEqual({ ok: false, message: 'This variant no longer exists.' })
    expect(callCount('DELETE /api/admin/variants/:id')).toBe(1)
  })

  it('refuses invalid input without calling the API', async () => {
    expect(await deleteVariantAction({ productId: 1, variantId: 'x' })).toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    expect(callCount('GET /api/admin/products/:id')).toBe(0)
  })

  it('ends a session the API no longer accepts and comes back to the product', async () => {
    server.use(http.delete(`${API}/api/admin/variants/:id`, unauthorized))
    await expect(redirectTarget(deleteVariantAction({ productId: 1, variantId: 11 }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2F1',
    )
  })
})

describe('product id used in the return path', () => {
  const badIds = [0, -1, 1.5, 2_147_483_648, Number.NaN, Number.POSITIVE_INFINITY, 1e21, '1', '../orders']

  it.each(badIds)('refuses the product id %j before any API call or redirect', async (productId) => {
    server.use(
      http.post(`${API}/api/admin/products/:id/variants`, unauthorized),
      http.put(`${API}/api/admin/variants/:id`, unauthorized),
      http.get(`${API}/api/admin/products/:id`, unauthorized),
    )
    await expect(addVariantAction({ productId, colorId: 2, sizeId: 3, stock: 1 })).resolves.toMatchObject({ ok: false })
    await expect(updateStockAction({ productId, variantId: 11, stock: 5, version: 'v1' })).resolves.toMatchObject({ ok: false })
    await expect(deleteVariantAction({ productId, variantId: 11 })).resolves.toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    expect(callCount('POST /api/admin/products/:id/variants')).toBe(0)
    expect(callCount('PUT /api/admin/variants/:id')).toBe(0)
    expect(callCount('GET /api/admin/products/:id')).toBe(0)
  })

  it('accepts the largest id the API can hold', async () => {
    server.use(http.put(`${API}/api/admin/variants/:id`, unauthorized))
    await expect(redirectTarget(updateStockAction({ productId: 2_147_483_647, variantId: 11, stock: 5, version: 'v1' }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2F2147483647',
    )
  })
})

describe('variant actions in Arabic', () => {
  const m = ar.admin.variants

  beforeEach(() => jar.set('locale', 'ar'))

  it('explains add problems in Arabic', async () => {
    expect(await addVariantAction({ productId: 1, colorId: 1, sizeId: 3, stock: 1 })).toEqual({ ok: false, message: m.messages.alreadyExists })
    expect(await addVariantAction({ productId: 1, colorId: 1, sizeId: 3, stock: -1 })).toEqual({
      ok: false,
      message: ar.errors.validationFailed,
      fieldErrors: { stock: m.validation.stockRange },
    })
    expect(await addVariantAction({ productId: 999, colorId: 2, sizeId: 3, stock: 1 })).toEqual({ ok: false, message: ar.admin.products.messages.gone })
  })

  it('explains a stock conflict and a missing variant in Arabic', async () => {
    sellFromVariant(12, 2)
    expect(await updateStockAction({ productId: 1, variantId: 12, stock: 50, version: 'v1' })).toMatchObject({
      ok: false,
      message: 'المخزون بقى 8 من ساعة ما فتحت الصفحة دي.',
    })
    expect(await updateStockAction({ productId: 1, variantId: 999, stock: 5, version: 'v1' })).toEqual({ ok: false, message: m.messages.gone })
    expect(await updateStockAction({ productId: 1, variantId: 12, stock: 1.5, version: 'v1' })).toMatchObject({
      fieldErrors: { stock: m.validation.stockWhole },
    })
  })

  it('explains delete outcomes in Arabic', async () => {
    expect(await deleteVariantAction({ productId: 1, variantId: 12 })).toEqual({ ok: false, message: m.messages.inUse })
    expect(await deleteVariantAction({ productId: 0, variantId: 12 })).toEqual({ ok: false, message: ar.errors.generic })
    expect(await deleteVariantAction({ productId: 999, variantId: 12 })).toEqual({ ok: false, message: ar.admin.products.messages.gone })
    setAdminProducts([adminProduct({ variants: [adminVariant()] })])
    expect(await deleteVariantAction({ productId: 1, variantId: 11 })).toEqual({ ok: true, notice: m.messages.lastVariant })
  })

  it('asks to try again in Arabic on a concurrent change', async () => {
    server.use(http.delete(`${API}/api/admin/variants/:id`, () => apiError(409, 'stockChanged', 'Changed.')))
    expect(await deleteVariantAction({ productId: 1, variantId: 11 })).toEqual({ ok: false, message: m.messages.tryAgain })
  })
})
