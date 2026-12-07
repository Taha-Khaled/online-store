// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getDashboard } from '@/lib/api/admin/dashboard'
import { changeOrderStatus, getAdminOrder, getAdminOrders } from '@/lib/api/admin/orders'
import { isApiError } from '@/lib/api/errors'
import { adminOrder } from '../../../fixtures/admin'
import { createCookieJar, type CookieJar } from '../../../helpers/cookie-jar'
import { setAdminOrders } from '../../../msw/admin'
import { server } from '../../../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const API = 'http://api.test'

beforeEach(() => {
  jar = createCookieJar({ store_at: 'admin-token' })
})

describe('admin orders API', () => {
  it('sends the filters as query parameters with a page size of 20', async () => {
    let url: URL | undefined
    server.use(
      http.get(`${API}/api/admin/orders`, ({ request }) => {
        url = new URL(request.url)
        return HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 })
      }),
    )
    await getAdminOrders({ status: 'Pending', search: 'ORD-0008', from: '2026-11-30T22:00:00Z', to: '2026-12-01T22:00:00Z', page: 1 })
    expect(Object.fromEntries(url!.searchParams)).toEqual({
      status: 'Pending',
      search: 'ORD-0008',
      from: '2026-11-30T22:00:00Z',
      to: '2026-12-01T22:00:00Z',
      page: '1',
      pageSize: '20',
    })
  })

  it('lists newest first and searches by customer email', async () => {
    setAdminOrders([
      adminOrder({ id: 1, orderNumber: 'ORD-0001', createdAt: '2026-11-01T09:00:00Z' }),
      adminOrder({ id: 2, orderNumber: 'ORD-0002', createdAt: '2026-11-02T09:00:00Z' }),
    ])
    const page = await getAdminOrders({ search: 'CUSTOMER@store.local' })
    expect(page.items.map((o) => o.orderNumber)).toEqual(['ORD-0002', 'ORD-0001'])
    expect(page.items[0]).toMatchObject({ customerName: 'Demo Customer', itemCount: 1, total: 750 })
  })

  it('reads one order, or null for an unknown one', async () => {
    await expect(getAdminOrder(8)).resolves.toMatchObject({ orderNumber: 'ORD-0008', allowedNextStatuses: ['Confirmed', 'Cancelled'] })
    await expect(getAdminOrder(999)).resolves.toBeNull()
  })

  it('rethrows other errors when reading an order', async () => {
    server.use(http.get(`${API}/api/admin/orders/:id`, () => HttpResponse.json({}, { status: 500 })))
    await expect(getAdminOrder(8)).rejects.toSatisfy((e) => isApiError(e) && e.code === 'unexpected')
  })

  it('moves an order to an allowed status and reports a transition that is not allowed', async () => {
    await expect(changeOrderStatus(8, 'Confirmed')).resolves.toMatchObject({ status: 'Confirmed', allowedNextStatuses: ['Shipped', 'Cancelled'] })
    await expect(changeOrderStatus(8, 'Delivered')).rejects.toSatisfy(
      (e) => isApiError(e) && e.code === 'invalidStatusTransition' && JSON.stringify(e.details).includes('Shipped'),
    )
  })
})

describe('dashboard API', () => {
  it('asks for the UTC range and returns the figures', async () => {
    const stats = await getDashboard('2026-10-31T22:00:00Z', '2026-11-30T22:00:00Z')
    expect(stats).toMatchObject({ from: '2026-10-31T22:00:00Z', to: '2026-11-30T22:00:00Z', totalOrders: 8 })
    expect(stats.ordersByStatus).toEqual({ pending: 2, confirmed: 1, shipped: 1, delivered: 3, cancelled: 1 })
  })
})
