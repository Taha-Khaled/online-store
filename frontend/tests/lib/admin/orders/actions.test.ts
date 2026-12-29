// @vitest-environment node
import { http } from 'msw'
import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeOrderStatusAction } from '@/lib/admin/orders/actions'
import { ar } from '@/i18n/dictionaries/ar'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import type { OrderStatus } from '@/lib/api/types'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse } from '../../../fixtures/auth'
import { adminOrder } from '../../../fixtures/admin'
import { createCookieJar, type CookieJar } from '../../../helpers/cookie-jar'
import { redirectTarget } from '../../../helpers/redirect'
import { adminOrders, setAdminOrders } from '../../../msw/admin'
import { apiError, callCount } from '../../../msw/handlers'
import { server } from '../../../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const API = 'http://api.test'
const PATCH = 'PATCH /api/admin/orders/:id/status'
const statusNow = () => adminOrders()[0].status

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
  vi.mocked(revalidatePath).mockClear()
})

describe('changeOrderStatusAction (contracts/server-actions.md "Orders")', () => {
  it.each([
    ['Pending', 'Confirmed'],
    ['Confirmed', 'Shipped'],
    ['Shipped', 'Delivered'],
    ['Pending', 'Cancelled'],
    ['Confirmed', 'Cancelled'],
  ] as const)('moves a %s order to %s and refreshes', async (from: OrderStatus, to: OrderStatus) => {
    setAdminOrders([adminOrder({ status: from })])
    expect(await changeOrderStatusAction({ orderId: 8, status: to })).toEqual({ ok: true, notice: `The order is now ${to}.` })
    expect(statusNow()).toBe(to)
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('refreshes the page and explains when the status changed meanwhile', async () => {
    setAdminOrders([adminOrder({ status: 'Confirmed' })])
    expect(await changeOrderStatusAction({ orderId: 8, status: 'Confirmed' })).toEqual({
      ok: false,
      message: 'This order changed since you opened it. Its current status is shown.',
    })
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('asks to try again on an order conflict, without refreshing', async () => {
    server.use(http.patch(`${API}/api/admin/orders/:id/status`, () => apiError(409, 'orderConflict', 'Conflict.')))
    expect(await changeOrderStatusAction({ orderId: 8, status: 'Confirmed' })).toEqual({ ok: false, message: 'Please try again.' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('says an unknown order no longer exists', async () => {
    expect(await changeOrderStatusAction({ orderId: 99, status: 'Confirmed' })).toEqual({
      ok: false,
      message: 'This order no longer exists.',
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('ends a session the API no longer accepts and comes back to the order', async () => {
    server.use(http.patch(`${API}/api/admin/orders/:id/status`, () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(changeOrderStatusAction({ orderId: 8, status: 'Confirmed' }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Forders%2F8',
    )
  })

  it.each([
    ['a missing body', undefined],
    ['an unknown status', { orderId: 8, status: 'Refunded' }],
    ['a lower-case status', { orderId: 8, status: 'confirmed' }],
    ['a status number', { orderId: 8, status: 1 }],
    ['an id of 0', { orderId: 0, status: 'Confirmed' }],
    ['a fractional id', { orderId: 1.5, status: 'Confirmed' }],
    ['an id above 2^31-1', { orderId: 2_147_483_648, status: 'Confirmed' }],
    ['an id as text', { orderId: '8', status: 'Confirmed' }],
  ])('refuses %s without calling the API', async (_case, input) => {
    expect(await changeOrderStatusAction(input)).toEqual({ ok: false, message: GENERIC_ERROR_MESSAGE })
    expect(callCount(PATCH)).toBe(0)
    expect(statusNow()).toBe('Pending')
  })
})

describe('order status action in Arabic', () => {
  const m = ar.admin.orders.messages

  beforeEach(() => {
    jar.set('locale', 'ar')
    setAdminOrders([adminOrder()])
  })

  it('says the new status in Arabic', async () => {
    expect(await changeOrderStatusAction({ orderId: 8, status: 'Confirmed' })).toEqual({ ok: true, notice: `الطلب بقى ${ar.orders.status.Confirmed}.` })
  })

  it('explains each refusal in Arabic', async () => {
    expect(await changeOrderStatusAction({ orderId: 8, status: 'Delivered' })).toEqual({ ok: false, message: m.changed })
    expect(await changeOrderStatusAction({ orderId: 999, status: 'Confirmed' })).toEqual({ ok: false, message: m.gone })
    server.use(http.patch(`${API}/api/admin/orders/:id/status`, () => apiError(409, 'orderConflict', 'Conflict.')))
    expect(await changeOrderStatusAction({ orderId: 8, status: 'Confirmed' })).toEqual({ ok: false, message: m.tryAgain })
    expect(await changeOrderStatusAction({ orderId: 0, status: 'Confirmed' })).toEqual({ ok: false, message: ar.errors.generic })
  })
})
