// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { createProductAction, setProductStatusAction, updateProductAction } from '@/lib/admin/products/actions'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { writeSession } from '@/lib/auth/cookies'
import { adminProduct } from '../../../fixtures/admin'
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
const details = {
  name: ' Test Hoodie ',
  slug: '',
  description: 'Warm.',
  price: 450,
  categoryId: 4,
  isFeatured: false,
}

const unauthorized = () => apiError(401, 'unauthorized', 'Authentication is required.')

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
  vi.mocked(revalidatePath).mockClear()
})

describe('createProductAction', () => {
  it('creates an inactive product with a generated slug and opens its edit page', async () => {
    const target = await redirectTarget(createProductAction(details))
    const created = adminProducts().find((p) => p.name === 'Test Hoodie')!
    expect(target).toBe(`/admin/products/${created.id}`)
    expect(created).toMatchObject({ slug: 'test-hoodie', isActive: false })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('sends a typed slug', async () => {
    await redirectTarget(createProductAction({ ...details, slug: 'warm-hoodie' }))
    expect(adminProducts().some((p) => p.slug === 'warm-hoodie')).toBe(true)
  })

  it('refuses invalid input on the server without calling the API', async () => {
    const result = await createProductAction({ ...details, name: '', price: 0 })
    expect(result).toEqual({
      ok: false,
      message: 'Please check the highlighted fields.',
      fieldErrors: { name: 'Name is required.', price: 'Price must be more than 0.' },
    })
    expect(callCount('POST /api/admin/products')).toBe(0)
  })

  it('shows a slug already used on the slug field', async () => {
    const result = await createProductAction({ ...details, slug: 'classic-cotton-t-shirt' })
    expect(result).toEqual({
      ok: false,
      message: 'This slug is already used by another product.',
      fieldErrors: { slug: 'This slug is already used by another product.' },
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("puts the API's field errors on the form's fields", async () => {
    server.use(
      http.post(`${API}/api/admin/products`, () =>
        apiError(400, 'validationFailed', 'Validation failed.', { slug: ["The slug 'filters' is reserved."], other: ['Ignored.'] }),
      ),
    )
    expect(await createProductAction({ ...details, slug: 'filter' })).toEqual({
      ok: false,
      message: 'Please check the highlighted fields.',
      fieldErrors: { slug: "The slug 'filters' is reserved." },
    })
  })

  it('ends a session the API no longer accepts and comes back to the new-product page', async () => {
    server.use(http.post(`${API}/api/admin/products`, unauthorized))
    await expect(redirectTarget(createProductAction(details))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2Fnew',
    )
  })

  it('explains that the API cannot be reached', async () => {
    server.use(http.post(`${API}/api/admin/products`, () => HttpResponse.error()))
    expect(await createProductAction(details)).toEqual({
      ok: false,
      message: "We can't reach the store right now. Please try again in a moment.",
    })
  })
})

describe('updateProductAction', () => {
  it('saves the details and refreshes', async () => {
    const result = await updateProductAction(1, { ...details, slug: 'classic-cotton-t-shirt', name: 'Classic Tee' })
    expect(result).toEqual({ ok: true })
    expect(adminProducts()[0]).toMatchObject({ name: 'Classic Tee', slug: 'classic-cotton-t-shirt' })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('keeps the current slug when the field was cleared', async () => {
    await updateProductAction(1, { ...details, name: 'Renamed Tee' })
    expect(adminProducts()[0]).toMatchObject({ name: 'Renamed Tee', slug: 'classic-cotton-t-shirt' })
  })

  it('says when the product no longer exists', async () => {
    expect(await updateProductAction(99, details)).toEqual({ ok: false, message: 'This product no longer exists.' })
  })

  it('shows a slug taken by another product on the slug field', async () => {
    setAdminProducts([adminProduct(), adminProduct({ id: 2, slug: 'slim-fit-chinos' })])
    const result = await updateProductAction(1, { ...details, slug: 'slim-fit-chinos' })
    expect(result).toMatchObject({ ok: false, fieldErrors: { slug: 'This slug is already used by another product.' } })
  })

  it('refuses invalid input or id without calling the API', async () => {
    expect(await updateProductAction(1, { ...details, slug: 'filters' })).toMatchObject({
      ok: false,
      fieldErrors: { slug: 'This slug is reserved. Choose another one.' },
    })
    expect(await updateProductAction(0, details)).toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    expect(callCount('PUT /api/admin/products/:id')).toBe(0)
  })

  it('ends a session the API no longer accepts and comes back to the edit page', async () => {
    server.use(http.put(`${API}/api/admin/products/:id`, unauthorized))
    await expect(redirectTarget(updateProductAction(1, details))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2F1',
    )
  })
})

describe('setProductStatusAction', () => {
  it('activates a ready product', async () => {
    setAdminProducts([adminProduct({ isActive: false })])
    expect(await setProductStatusAction({ productId: 1, active: true })).toEqual({ ok: true })
    expect(adminProducts()[0].isActive).toBe(true)
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('says the product left the store when deactivated', async () => {
    expect(await setProductStatusAction({ productId: 1, active: false })).toEqual({
      ok: true,
      notice: 'The product is no longer shown in the store.',
    })
    expect(adminProducts()[0].isActive).toBe(false)
  })

  it.each([
    [{ variants: [], images: [] }, { variants: true, images: true }],
    [{ images: [] }, { variants: false, images: true }],
    [{ variants: [] }, { variants: true, images: false }],
  ])('names what a product lacks before activating (AC 4)', async (change, missing) => {
    setAdminProducts([adminProduct({ isActive: false, ...change })])
    expect(await setProductStatusAction({ productId: 1, active: true })).toEqual({
      ok: false,
      message: 'Add at least one variant and one image before activating.',
      missing,
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('treats missing details as nothing there', async () => {
    server.use(http.patch(`${API}/api/admin/products/:id/status`, () => apiError(409, 'productNotReady', 'Not ready.')))
    expect(await setProductStatusAction({ productId: 1, active: true })).toMatchObject({ missing: { variants: true, images: true } })
  })

  it('says when the product no longer exists', async () => {
    expect(await setProductStatusAction({ productId: 99, active: false })).toEqual({ ok: false, message: 'This product no longer exists.' })
  })

  it('refuses invalid input without calling the API', async () => {
    expect(await setProductStatusAction({ productId: 1, active: 'yes' })).toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    expect(callCount('PATCH /api/admin/products/:id/status')).toBe(0)
  })

  it('ends a session the API no longer accepts and comes back to the edit page', async () => {
    server.use(http.patch(`${API}/api/admin/products/:id/status`, unauthorized))
    await expect(redirectTarget(setProductStatusAction({ productId: 7, active: true }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%2F7',
    )
  })
})

describe('product actions in Arabic', () => {
  const m = ar.admin.products

  beforeEach(() => jar.set('locale', 'ar'))

  it('explains invalid input in Arabic', async () => {
    expect(await createProductAction({ ...details, name: '', price: 0 })).toEqual({
      ok: false,
      message: ar.errors.validationFailed,
      fieldErrors: { name: m.validation.nameRequired, price: m.validation.pricePositive },
    })
  })

  it('shows a taken slug in Arabic on the slug field', async () => {
    expect(await createProductAction({ ...details, slug: 'classic-cotton-t-shirt' })).toEqual({
      ok: false,
      message: m.messages.slugTaken,
      fieldErrors: { slug: m.messages.slugTaken },
    })
  })

  it('says in Arabic when the product is gone, or the id is bad', async () => {
    expect(await updateProductAction(999, details)).toEqual({ ok: false, message: m.messages.gone })
    expect(await updateProductAction(0, details)).toEqual({ ok: false, message: ar.errors.generic })
    expect(await setProductStatusAction({ productId: 0, active: true })).toEqual({ ok: false, message: ar.errors.generic })
  })

  it('explains activation and deactivation in Arabic', async () => {
    expect(await setProductStatusAction({ productId: 1, active: false })).toEqual({ ok: true, notice: m.messages.deactivated })
    setAdminProducts([adminProduct({ isActive: false, images: [] })])
    expect(await setProductStatusAction({ productId: 1, active: true })).toEqual({
      ok: false,
      message: m.messages.notReady,
      missing: { variants: false, images: true },
    })
  })

  it('uses the shared Arabic message for other API errors', async () => {
    server.use(http.post(`${API}/api/admin/products`, () => HttpResponse.error()))
    expect(await createProductAction(details)).toEqual({ ok: false, message: ar.errors.networkError })
  })
})
