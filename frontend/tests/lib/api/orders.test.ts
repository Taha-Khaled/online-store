// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { isApiError } from '@/lib/api/errors'
import { cancelOrder, getOrder, getOrders, ORDERS_PAGE_SIZE, placeOrder } from '@/lib/api/orders'
import { cartItem, RIBBED_TOP_WHITE_S } from '../../fixtures/cart'
import { confirmedOrder, orderDetails, pendingOrder } from '../../fixtures/orders'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'
import { apiError } from '../../msw/handlers'
import { server } from '../../msw/server'
import { serverCart, setServerCart, setServerOrders } from '../../msw/shopping'

let jar: CookieJar

vi.mock('next/headers', () => ({ cookies: async () => jar }))

const API = 'http://api.test'

const shipping = {
  shippingName: 'Demo Customer',
  shippingPhone: '+201000000002',
  city: 'Cairo',
  addressLine: '12 Tahrir Street',
}

beforeEach(() => {
  jar = createCookieJar({ store_at: 'access-1' })
})

describe('orders API', () => {
  it('places an order from the server cart', async () => {
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2)])
    const order = await placeOrder(shipping)
    expect(order).toMatchObject({ status: 'Pending', total: 650, shippingName: 'Demo Customer' })
    expect(serverCart()).toEqual([])
  })

  it('lists orders with a page size of 10, newest first', async () => {
    let url: URL | undefined
    setServerOrders([orderDetails({ id: 1, orderNumber: 'ORD-0001' }), orderDetails({ id: 2, orderNumber: 'ORD-0002' })])
    server.events.on('request:start', ({ request }) => {
      if (request.url.includes('/api/orders')) url = new URL(request.url)
    })
    const page = await getOrders(2)
    server.events.removeAllListeners()
    expect(url?.searchParams.get('page')).toBe('2')
    expect(url?.searchParams.get('pageSize')).toBe(String(ORDERS_PAGE_SIZE))
    expect(page).toMatchObject({ page: 2, totalCount: 2, items: [] })
    await expect(getOrders(1)).resolves.toMatchObject({ items: [{ orderNumber: 'ORD-0002' }, { orderNumber: 'ORD-0001' }] })
  })

  it('reads one order, or null when it is unknown or another customer’s', async () => {
    setServerOrders([pendingOrder])
    await expect(getOrder(pendingOrder.id)).resolves.toMatchObject({ orderNumber: pendingOrder.orderNumber })
    await expect(getOrder(12345)).resolves.toBeNull()
  })

  it('rethrows other errors when reading an order', async () => {
    server.use(http.get(`${API}/api/orders/:id`, () => HttpResponse.json({}, { status: 500 })))
    await expect(getOrder(1)).rejects.toSatisfy((e) => isApiError(e) && e.code === 'unexpected')
  })

  it('cancels a Pending order and refuses a Confirmed one', async () => {
    setServerOrders([orderDetails(), confirmedOrder])
    await expect(cancelOrder(pendingOrder.id)).resolves.toMatchObject({ status: 'Cancelled', canCancel: false })
    await expect(cancelOrder(confirmedOrder.id)).rejects.toSatisfy(
      (e) => isApiError(e) && e.code === 'orderCannotBeCancelled',
    )
  })

  it('passes the API error code through', async () => {
    server.use(http.post(`${API}/api/orders/:id/cancel`, () => apiError(409, 'orderConflict', 'Conflict.')))
    await expect(cancelOrder(9)).rejects.toSatisfy((e) => isApiError(e) && e.code === 'orderConflict')
  })
})
