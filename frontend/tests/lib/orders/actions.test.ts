// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { writeSession } from '@/lib/auth/cookies'
import { cancelOrderAction, placeOrderAction } from '@/lib/orders/actions'
import { authResponse, customerUser } from '../../fixtures/auth'
import { cartItem, RIBBED_TOP_WHITE_S, TSHIRT_BLACK_M } from '../../fixtures/cart'
import { confirmedOrder, orderDetails, pendingOrder } from '../../fixtures/orders'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'
import { redirectTarget } from '../../helpers/redirect'
import { apiError, callCount } from '../../msw/handlers'
import { server } from '../../msw/server'
import { serverCart, serverOrders, setServerCart, setServerOrders } from '../../msw/shopping'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const API = 'http://api.test'
const shipping = {
  shippingName: ' Demo Customer ',
  shippingPhone: '+201000000002',
  city: 'Cairo',
  addressLine: '12 Tahrir Street',
  notes: '',
}

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(customerUser))
  vi.mocked(revalidatePath).mockClear()
})

describe('placeOrderAction', () => {
  it('validates the details again on the server in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    await expect(placeOrderAction({ ...shipping, city: 'C' })).resolves.toEqual({
      ok: false,
      fieldErrors: { city: ar.validation.cityMin },
    })
    expect(callCount('POST /api/orders')).toBe(0)
  })

  it('places the order, refreshes the header and goes to the confirmation (AC 6)', async () => {
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2)])
    const target = await redirectTarget(placeOrderAction(shipping))
    const [order] = serverOrders()
    expect(target).toBe(`/account/orders/${order.id}?placed=1`)
    expect(order).toMatchObject({ total: 650, shippingName: 'Demo Customer', notes: null })
    expect(serverCart()).toEqual([])
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('posts the trimmed details, leaving out empty notes, and keeps written notes', async () => {
    const bodies: unknown[] = []
    server.use(
      http.post(`${API}/api/orders`, async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json({ id: 77 }, { status: 201 })
      }),
    )
    await redirectTarget(placeOrderAction(shipping))
    await redirectTarget(placeOrderAction({ ...shipping, notes: ' Call first ' }))
    expect(bodies).toEqual([
      { shippingName: 'Demo Customer', shippingPhone: '+201000000002', city: 'Cairo', addressLine: '12 Tahrir Street' },
      { shippingName: 'Demo Customer', shippingPhone: '+201000000002', city: 'Cairo', addressLine: '12 Tahrir Street', notes: 'Call first' },
    ])
  })

  it('returns field errors for invalid details without calling the API', async () => {
    await expect(placeOrderAction({ ...shipping, city: '', shippingPhone: '0100abc' })).resolves.toEqual({
      ok: false,
      fieldErrors: { city: 'City is required.', shippingPhone: 'Use digits only, with an optional leading +.' },
    })
    await expect(placeOrderAction(null)).resolves.toMatchObject({ ok: false, fieldErrors: expect.any(Object) })
    expect(callCount('POST /api/orders')).toBe(0)
  })

  it('names each changed item from the current cart, with what can still be bought (AC 7)', async () => {
    const top = cartItem(RIBBED_TOP_WHITE_S, 2)
    const tee = cartItem(TSHIRT_BLACK_M, 2)
    setServerCart([top, tee])
    await expect(placeOrderAction(shipping)).resolves.toEqual({
      ok: false,
      changedItems: [{ name: 'Classic Cotton T-Shirt', colorName: 'Black', sizeName: 'M', status: 'quantityReduced', maxQuantity: 1 }],
    })
    expect(serverOrders()).toEqual([])
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('calls an item it cannot match "An item"', async () => {
    server.use(
      http.post(`${API}/api/orders`, () =>
        apiError(409, 'cartChanged', 'Changed.', undefined, { items: [{ itemId: 999, variantId: 5, status: 'unavailable', maxQuantity: 0 }] }),
      ),
    )
    await expect(placeOrderAction(shipping)).resolves.toEqual({
      ok: false,
      changedItems: [{ name: 'An item', colorName: null, sizeName: null, status: 'unavailable', maxQuantity: 0 }],
    })
  })

  it('calls an item it cannot match "منتج" for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    server.use(
      http.post(`${API}/api/orders`, () =>
        apiError(409, 'cartChanged', 'Changed.', undefined, { items: [{ itemId: 999, variantId: 5, status: 'unavailable', maxQuantity: 0 }] }),
      ),
    )
    await expect(placeOrderAction(shipping)).resolves.toMatchObject({ changedItems: [{ name: 'منتج' }] })
  })

  it('still reports the changes when the cart cannot be read to name them', async () => {
    server.use(
      http.post(`${API}/api/orders`, () =>
        apiError(409, 'cartChanged', 'Changed.', undefined, { items: [{ itemId: 1, variantId: 5, status: 'outOfStock', maxQuantity: 0 }] }),
      ),
      http.get(`${API}/api/cart`, () => HttpResponse.error()),
    )
    await expect(placeOrderAction(shipping)).resolves.toMatchObject({ changedItems: [{ name: 'An item', status: 'outOfStock' }] })
  })

  it('treats cartChanged without details as no listed items', async () => {
    server.use(http.post(`${API}/api/orders`, () => apiError(409, 'cartChanged', 'Changed.')))
    await expect(placeOrderAction(shipping)).resolves.toEqual({ ok: false, changedItems: [] })
  })

  it('sends an empty cart back to /cart with a message (FR-027)', async () => {
    await expect(redirectTarget(placeOrderAction(shipping))).resolves.toBe('/cart?notice=empty')
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('asks to try again after a checkout conflict, keeping the form', async () => {
    server.use(http.post(`${API}/api/orders`, () => apiError(409, 'checkoutConflict', 'Conflict.')))
    await expect(placeOrderAction(shipping)).resolves.toEqual({ ok: false, formError: 'Please try again.' })
  })

  it('asks to try again in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    server.use(http.post(`${API}/api/orders`, () => apiError(409, 'checkoutConflict', 'Conflict.')))
    await expect(placeOrderAction(shipping)).resolves.toEqual({ ok: false, formError: ar.errors.checkoutConflict })
  })

  it('uses the Arabic generic message for a validation failure without known fields', async () => {
    jar.set('locale', 'ar')
    server.use(http.post(`${API}/api/orders`, () => apiError(400, 'validationFailed', 'Invalid.', { other: ['x'] })))
    await expect(placeOrderAction(shipping)).resolves.toEqual({ ok: false, formError: ar.errors.validationFailed })
  })

  it("puts the API's field errors on the matching fields", async () => {
    server.use(http.post(`${API}/api/orders`, () => apiError(400, 'validationFailed', 'Invalid.', { city: ['City is too short.'], other: ['x'] })))
    await expect(placeOrderAction(shipping)).resolves.toEqual({ ok: false, fieldErrors: { city: 'City is too short.' } })
  })

  it('falls back to a form message for a validation error on no known field', async () => {
    server.use(http.post(`${API}/api/orders`, () => apiError(400, 'validationFailed', 'Invalid.', { other: ['x'] })))
    await expect(placeOrderAction(shipping)).resolves.toEqual({ ok: false, formError: 'Please check the highlighted fields.' })
  })

  it('shows the generic message for anything else', async () => {
    server.use(http.post(`${API}/api/orders`, () => HttpResponse.json({}, { status: 500 })))
    await expect(placeOrderAction(shipping)).resolves.toEqual({ ok: false, formError: GENERIC_ERROR_MESSAGE })
  })

  it('sends an ended session to log in and back to /checkout', async () => {
    server.use(http.post(`${API}/api/orders`, () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(placeOrderAction(shipping))).resolves.toBe('/auth/session-ended?returnUrl=%2Fcheckout')
  })

  it("lets Next.js's internal errors through", async () => {
    const { DynamicServerError } = await import('next/dist/client/components/hooks-server-context')
    const signal = new DynamicServerError('dynamic')
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(signal)
    await expect(placeOrderAction(shipping)).rejects.toBe(signal)
    fetchSpy.mockRestore()
  })
})

describe('cancelOrderAction (FR-031)', () => {
  beforeEach(() => {
    setServerOrders([orderDetails(), confirmedOrder])
  })

  it('cancels a Pending order and refreshes the page (AC 9)', async () => {
    await expect(cancelOrderAction({ orderId: pendingOrder.id })).resolves.toEqual({ ok: true })
    expect(serverOrders()[0]).toMatchObject({ status: 'Cancelled', canCancel: false })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('explains an order that can no longer be cancelled and refreshes to show its status', async () => {
    await expect(cancelOrderAction({ orderId: confirmedOrder.id })).resolves.toEqual({
      ok: false,
      message: 'This order can no longer be cancelled.',
    })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('asks to try again after a conflict, without refreshing', async () => {
    server.use(http.post(`${API}/api/orders/:id/cancel`, () => apiError(409, 'orderConflict', 'Conflict.')))
    await expect(cancelOrderAction({ orderId: pendingOrder.id })).resolves.toEqual({ ok: false, message: 'Please try again.' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('reports an unknown order in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    await expect(cancelOrderAction({ orderId: 12345 })).resolves.toEqual({ ok: false, message: ar.errors.orderNotFound })
  })

  it('reports an unknown order', async () => {
    await expect(cancelOrderAction({ orderId: 12345 })).resolves.toEqual({ ok: false, message: "We couldn't find that order." })
  })

  it.each([{ orderId: 0 }, { orderId: '9' }, { orderId: 1.5 }, null])('refuses %j without calling the API', async (input) => {
    await expect(cancelOrderAction(input)).resolves.toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    expect(callCount('POST /api/orders/:id/cancel')).toBe(0)
  })

  it('sends an ended session to log in and back to the order', async () => {
    server.use(http.post(`${API}/api/orders/:id/cancel`, () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(cancelOrderAction({ orderId: 9 }))).resolves.toBe('/auth/session-ended?returnUrl=%2Faccount%2Forders%2F9')
  })

  it("lets Next.js's internal errors through", async () => {
    const { DynamicServerError } = await import('next/dist/client/components/hooks-server-context')
    const signal = new DynamicServerError('dynamic')
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(signal)
    await expect(cancelOrderAction({ orderId: 9 })).rejects.toBe(signal)
    fetchSpy.mockRestore()
  })
})
