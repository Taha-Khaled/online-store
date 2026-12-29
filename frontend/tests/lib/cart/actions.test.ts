// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { writeSession } from '@/lib/auth/cookies'
import { addToCartAction, clearCartAction, removeCartItemAction, updateCartItemAction } from '@/lib/cart/actions'
import { authResponse, customerUser } from '../../fixtures/auth'
import { cartItem, RIBBED_TOP_WHITE_S, TSHIRT_BLACK_M, TSHIRT_WHITE_L } from '../../fixtures/cart'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'
import { redirectTarget } from '../../helpers/redirect'
import { apiError, callCount } from '../../msw/handlers'
import { server } from '../../msw/server'
import { serverCart, setServerCart } from '../../msw/shopping'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const API = 'http://api.test'
const unauthorized = () => apiError(401, 'unauthorized', 'Authentication is required.')

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(customerUser))
  vi.mocked(revalidatePath).mockClear()
})

describe('addToCartAction', () => {
  it('adds to the server cart and refreshes the layout (header count)', async () => {
    await expect(addToCartAction({ variantId: RIBBED_TOP_WHITE_S, quantity: 2 })).resolves.toEqual({ ok: true })
    expect(serverCart()).toMatchObject([{ variantId: RIBBED_TOP_WHITE_S, quantity: 2 }])
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('explains the 5-per-item limit', async () => {
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 4)])
    await expect(addToCartAction({ variantId: RIBBED_TOP_WHITE_S, quantity: 2 })).resolves.toEqual({
      ok: false,
      message: 'You can buy at most 5 of each item.',
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('gives the total still available for insufficientStock', async () => {
    await expect(addToCartAction({ variantId: TSHIRT_BLACK_M, quantity: 2 })).resolves.toEqual({
      ok: false,
      message: 'Only 1 available in total.',
    })
  })

  it('says a sold-out size is out of stock', async () => {
    await expect(addToCartAction({ variantId: TSHIRT_WHITE_L, quantity: 1 })).resolves.toEqual({
      ok: false,
      message: 'This size is out of stock.',
    })
  })

  it('falls back to the generic stock message when the details are missing', async () => {
    server.use(http.post(`${API}/api/cart/items`, () => apiError(409, 'insufficientStock', 'Not enough stock.')))
    await expect(addToCartAction({ variantId: 1, quantity: 1 })).resolves.toEqual({
      ok: false,
      message: 'There is not enough stock for this item.',
    })
  })

  it('gives the stock message in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    server.use(http.post(`${API}/api/cart/items`, () => apiError(409, 'insufficientStock', 'Not enough stock.')))
    await expect(addToCartAction({ variantId: 1, quantity: 1 })).resolves.toEqual({ ok: false, message: ar.errors.insufficientStock })
  })

  it('gives the total still available, or a sold-out size, in Arabic', async () => {
    jar.set('locale', 'ar')
    await expect(addToCartAction({ variantId: TSHIRT_BLACK_M, quantity: 2 })).resolves.toEqual({ ok: false, message: 'المتاح كله 1 بس.' })
    await expect(addToCartAction({ variantId: TSHIRT_WHITE_L, quantity: 1 })).resolves.toEqual({ ok: false, message: 'المقاس ده خلص.' })
  })

  it('refuses invalid input with the Arabic generic message', async () => {
    jar.set('locale', 'ar')
    await expect(addToCartAction(null)).resolves.toEqual({ ok: false, message: ar.errors.generic })
    await expect(updateCartItemAction({ itemId: 5, quantity: 0 })).resolves.toEqual({ ok: false, message: ar.errors.generic })
    await expect(removeCartItemAction({ itemId: 0 })).resolves.toEqual({ ok: false, message: ar.errors.generic })
  })

  it('maps other codes to the Arabic message, never the API text', async () => {
    jar.set('locale', 'ar')
    server.use(http.post(`${API}/api/cart/items`, () => apiError(409, 'cartFull', 'Cart is full (server text).')))
    await expect(addToCartAction({ variantId: 1, quantity: 1 })).resolves.toEqual({ ok: false, message: ar.errors.cartFull })
  })

  it.each([
    ['cartFull', 409, 'Your cart is full (30 different items).'],
    ['variantNotFound', 404, 'This item is no longer available.'],
    ['internalError', 500, GENERIC_ERROR_MESSAGE],
  ])('maps %s to a friendly message', async (code, status, message) => {
    server.use(http.post(`${API}/api/cart/items`, () => apiError(status, code, 'raw API text')))
    await expect(addToCartAction({ variantId: 1, quantity: 1 })).resolves.toEqual({ ok: false, message })
  })

  it.each([
    { variantId: 0, quantity: 1 },
    { variantId: 1, quantity: 6 },
    { variantId: 1.5, quantity: 1 },
    { variantId: '1', quantity: 1 },
    null,
  ])('refuses invalid input %j without calling the API', async (input) => {
    await expect(addToCartAction(input)).resolves.toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    expect(callCount('POST /api/cart/items')).toBe(0)
  })

  it('sends an ended session to log in and back to the product page', async () => {
    server.use(http.post(`${API}/api/cart/items`, unauthorized))
    await expect(
      redirectTarget(addToCartAction({ variantId: 1, quantity: 1, returnPath: '/products/basic-ribbed-top' })),
    ).resolves.toBe('/auth/session-ended?returnUrl=%2Fproducts%2Fbasic-ribbed-top')
  })

  it('ignores an unsafe return path', async () => {
    server.use(http.post(`${API}/api/cart/items`, unauthorized))
    await expect(redirectTarget(addToCartAction({ variantId: 1, quantity: 1, returnPath: '//evil.com' }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2F',
    )
  })

  it("lets Next.js's internal errors through instead of reporting a message", async () => {
    const { DynamicServerError } = await import('next/dist/client/components/hooks-server-context')
    const signal = new DynamicServerError('dynamic')
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(signal)
    await expect(addToCartAction({ variantId: 1, quantity: 1 })).rejects.toBe(signal)
    fetchSpy.mockRestore()
  })
})

describe('updateCartItemAction', () => {
  const line = cartItem(RIBBED_TOP_WHITE_S, 1)

  it('sets the quantity and refreshes', async () => {
    setServerCart([line])
    await expect(updateCartItemAction({ itemId: line.itemId, quantity: 3 })).resolves.toEqual({ ok: true })
    expect(serverCart()[0].quantity).toBe(3)
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('gives the total still available when stock is short', async () => {
    const tee = cartItem(TSHIRT_BLACK_M, 1)
    setServerCart([tee])
    await expect(updateCartItemAction({ itemId: tee.itemId, quantity: 2 })).resolves.toEqual({
      ok: false,
      message: 'Only 1 available in total.',
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it.each([
    ['cartItemNotFound', 'This item is no longer in your cart.'],
    ['variantNotFound', 'This item is no longer available.'],
  ])('refreshes the cart and explains %s', async (code, message) => {
    server.use(http.put(`${API}/api/cart/items/:itemId`, () => apiError(404, code, 'raw')))
    await expect(updateCartItemAction({ itemId: 5, quantity: 1 })).resolves.toEqual({ ok: false, message })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('refuses invalid input and sends an ended session back to /cart', async () => {
    await expect(updateCartItemAction({ itemId: 5, quantity: 0 })).resolves.toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    server.use(http.put(`${API}/api/cart/items/:itemId`, unauthorized))
    await expect(redirectTarget(updateCartItemAction({ itemId: 5, quantity: 1 }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fcart',
    )
  })
})

describe('removeCartItemAction', () => {
  it('removes the line and refreshes', async () => {
    const line = cartItem(RIBBED_TOP_WHITE_S, 1)
    setServerCart([line])
    await expect(removeCartItemAction({ itemId: line.itemId })).resolves.toEqual({ ok: true })
    expect(serverCart()).toEqual([])
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('treats a line that is already gone as removed', async () => {
    await expect(removeCartItemAction({ itemId: 12345 })).resolves.toEqual({ ok: true })
    expect(revalidatePath).toHaveBeenCalled()
  })

  it('reports other errors and refuses invalid input', async () => {
    server.use(http.delete(`${API}/api/cart/items/:itemId`, () => HttpResponse.json({}, { status: 500 })))
    await expect(removeCartItemAction({ itemId: 1 })).resolves.toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    await expect(removeCartItemAction({ itemId: -1 })).resolves.toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
  })
})

describe('clearCartAction', () => {
  it('empties the cart and refreshes', async () => {
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 1)])
    await expect(clearCartAction()).resolves.toEqual({ ok: true })
    expect(serverCart()).toEqual([])
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('reports a failure and sends an ended session back to /cart', async () => {
    server.use(http.delete(`${API}/api/cart`, () => HttpResponse.error()))
    await expect(clearCartAction()).resolves.toMatchObject({ ok: false })
    server.use(http.delete(`${API}/api/cart`, unauthorized))
    await expect(redirectTarget(clearCartAction())).resolves.toBe('/auth/session-ended?returnUrl=%2Fcart')
  })
})
