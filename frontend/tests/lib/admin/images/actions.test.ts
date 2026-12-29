// @vitest-environment node
import { http } from 'msw'
import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteImageAction, updateImageAction } from '@/lib/admin/images/actions'
import { ar } from '@/i18n/dictionaries/ar'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { writeSession } from '@/lib/auth/cookies'
import { adminImage, adminProduct } from '../../../fixtures/admin'
import { adminUser, authResponse } from '../../../fixtures/auth'
import { createCookieJar, type CookieJar } from '../../../helpers/cookie-jar'
import { redirectTarget } from '../../../helpers/redirect'
import { adminProducts, setAdminProducts } from '../../../msw/admin'
import { apiError, callCount } from '../../../msw/handlers'
import { server } from '../../../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const API = 'http://api.test'
const unauthorized = () => apiError(401, 'unauthorized', 'Authentication is required.')
const image = (id: number) => adminProducts()[0].images.find((i) => i.id === id)
const twoImages = () =>
  setAdminProducts([adminProduct({ images: [adminImage(), adminImage({ id: 22, url: '/images/uploads/22.png', displayOrder: 2, isMain: false })] })])

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
  vi.mocked(revalidatePath).mockClear()
})

describe('updateImageAction', () => {
  it('makes another image main and refreshes (AC 8)', async () => {
    twoImages()
    expect(await updateImageAction({ productId: 1, imageId: 22, isMain: true })).toEqual({ ok: true })
    expect(image(22)?.isMain).toBe(true)
    expect(image(21)?.isMain).toBe(false)
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('changes the display order (AC 8)', async () => {
    twoImages()
    expect(await updateImageAction({ productId: 1, imageId: 22, displayOrder: 5 })).toEqual({ ok: true })
    expect(image(22)?.displayOrder).toBe(5)
  })

  it('refuses an invalid change without calling the API', async () => {
    expect(await updateImageAction({ productId: 1, imageId: 21, displayOrder: 0 })).toEqual({
      ok: false,
      message: 'Please check the highlighted fields.',
      fieldErrors: { displayOrder: 'Display order must be between 1 and 1,000.' },
    })
    expect(await updateImageAction({ productId: 1, imageId: 21 })).toMatchObject({ ok: false })
    expect(callCount('PATCH /api/admin/images/:id')).toBe(0)
  })

  it("puts the API's display order error on the field", async () => {
    server.use(http.patch(`${API}/api/admin/images/:id`, () => apiError(400, 'validationFailed', 'Bad.', { displayOrder: ['Too big.'] })))
    expect(await updateImageAction({ productId: 1, imageId: 21, displayOrder: 3 })).toEqual({
      ok: false,
      message: 'Please check the highlighted fields.',
      fieldErrors: { displayOrder: 'Too big.' },
    })
  })

  it('asks to try again on a concurrent change and says when the image is gone', async () => {
    expect(await updateImageAction({ productId: 1, imageId: 99, isMain: true })).toEqual({ ok: false, message: 'This image no longer exists.' })
    server.use(http.patch(`${API}/api/admin/images/:id`, () => apiError(409, 'imageConflict', 'Changed.')))
    expect(await updateImageAction({ productId: 1, imageId: 21, isMain: true })).toEqual({ ok: false, message: 'Please try again.' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('ends a session the API no longer accepts and comes back to the product', async () => {
    server.use(http.patch(`${API}/api/admin/images/:id`, unauthorized))
    await expect(redirectTarget(updateImageAction({ productId: 1, imageId: 21, isMain: true }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2F1',
    )
  })
})

describe('deleteImageAction', () => {
  it('deletes an image and refreshes (AC 8)', async () => {
    twoImages()
    expect(await deleteImageAction({ productId: 1, imageId: 22 })).toEqual({ ok: true })
    expect(image(22)).toBeUndefined()
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
    expect(callCount('GET /api/admin/products/:id')).toBe(2)
  })

  it("says when the last image took an active product out of the store (AC 8)", async () => {
    expect(await deleteImageAction({ productId: 1, imageId: 21 })).toEqual({
      ok: true,
      notice: "That was the product's last image, so the product was deactivated.",
    })
    expect(adminProducts()[0].isActive).toBe(false)
  })

  it('says nothing more when the product was already inactive', async () => {
    setAdminProducts([adminProduct({ isActive: false })])
    expect(await deleteImageAction({ productId: 1, imageId: 21 })).toEqual({ ok: true })
  })

  it('says when the product or the image no longer exists, or to try again', async () => {
    expect(await deleteImageAction({ productId: 99, imageId: 21 })).toEqual({ ok: false, message: 'This product no longer exists.' })
    expect(await deleteImageAction({ productId: 1, imageId: 99 })).toEqual({ ok: false, message: 'This image no longer exists.' })
    server.use(http.delete(`${API}/api/admin/images/:id`, () => apiError(409, 'imageConflict', 'Changed.')))
    expect(await deleteImageAction({ productId: 1, imageId: 21 })).toEqual({ ok: false, message: 'Please try again.' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('ends a session the API no longer accepts and comes back to the product', async () => {
    server.use(http.delete(`${API}/api/admin/images/:id`, unauthorized))
    await expect(redirectTarget(deleteImageAction({ productId: 1, imageId: 21 }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2F1',
    )
  })
})

describe('ids used in the API path and the return path', () => {
  it.each([0, -1, 1.5, 2_147_483_648, Number.NaN, '1', '../orders'])('refuses the product or image id %j before any API call', async (id) => {
    await expect(updateImageAction({ productId: id, imageId: 21, isMain: true })).resolves.toMatchObject({ ok: false })
    await expect(updateImageAction({ productId: 1, imageId: id, isMain: true })).resolves.toMatchObject({ ok: false })
    await expect(deleteImageAction({ productId: id, imageId: 21 })).resolves.toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    await expect(deleteImageAction({ productId: 1, imageId: id })).resolves.toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    expect(callCount('PATCH /api/admin/images/:id')).toBe(0)
    expect(callCount('GET /api/admin/products/:id')).toBe(0)
  })
})

describe('image actions in Arabic', () => {
  const m = ar.admin.images

  beforeEach(() => jar.set('locale', 'ar'))

  it('explains update problems in Arabic', async () => {
    expect(await updateImageAction({ productId: 1, imageId: 21, displayOrder: 0 })).toEqual({
      ok: false,
      message: ar.errors.validationFailed,
      fieldErrors: { displayOrder: m.validation.orderRange },
    })
    expect(await updateImageAction({ productId: 1, imageId: 99, isMain: true })).toEqual({ ok: false, message: m.messages.imageGone })
    server.use(http.patch(`${API}/api/admin/images/:id`, () => apiError(409, 'imageConflict', 'Changed.')))
    expect(await updateImageAction({ productId: 1, imageId: 21, isMain: true })).toEqual({ ok: false, message: m.messages.tryAgain })
  })

  it('explains delete outcomes in Arabic', async () => {
    expect(await deleteImageAction({ productId: 0, imageId: 21 })).toEqual({ ok: false, message: ar.errors.generic })
    expect(await deleteImageAction({ productId: 99, imageId: 21 })).toEqual({ ok: false, message: ar.admin.products.messages.gone })
    expect(await deleteImageAction({ productId: 1, imageId: 21 })).toEqual({ ok: true, notice: m.messages.lastImage })
  })
})
