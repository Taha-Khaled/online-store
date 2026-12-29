import { render, screen, within } from '@testing-library/react'
import { http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AdminOrdersPage, { generateMetadata } from '@/app/admin/orders/page'
import { ar } from '@/i18n/dictionaries/ar'
import { writeSession } from '@/lib/auth/cookies'
import { adminOrder } from '../fixtures/admin'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { setAdminOrders } from '../msw/admin'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const API = 'http://api.test'
const page = (query: Record<string, string> = {}) => AdminOrdersPage({ searchParams: Promise.resolve(query) })

function captureOrdersQuery() {
  const seen: { params?: URLSearchParams } = {}
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (url.pathname === '/api/admin/orders') seen.params = url.searchParams
  })
  return seen
}

const rows = () => within(screen.getByRole('table', { name: 'Orders' })).getAllByRole('row').slice(1)
const orderNumbers = () => rows().map((row) => within(row).getByRole('link').textContent)

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
  setAdminOrders([
    adminOrder(),
    adminOrder({
      id: 9,
      orderNumber: 'ORD-0009',
      status: 'Shipped',
      createdAt: '2026-07-01T22:30:00Z',
      customer: { id: 5, fullName: 'Mona Adel', email: 'mona@store.local', phone: '+201000000005' },
      total: 1250.5,
    }),
  ])
})

afterEach(() => {
  server.events.removeAllListeners()
})

describe('admin orders page (US5)', () => {
  it('lists every order newest first with Cairo dates and EGP totals (AC 10, AC 11)', async () => {
    const seen = captureOrdersQuery()
    render(await page())
    expect((await generateMetadata()).title).toBe('Orders')
    expect(screen.getByRole('heading', { level: 1, name: 'Orders' })).toBeInTheDocument()
    expect(Object.fromEntries(seen.params!)).toEqual({ page: '1', pageSize: '20' })
    expect(orderNumbers()).toEqual(['ORD-0008', 'ORD-0009'])
    expect(screen.getByRole('status')).toHaveTextContent('2 orders')

    const [winter, summer] = rows()
    // 09:00 UTC in November is 11:00 in Cairo (UTC+2); 22:30 UTC on 1 July is 01:30 on 2 July (UTC+3).
    expect(winter).toHaveTextContent('25 Nov 2026, 11:00')
    expect(summer).toHaveTextContent('2 Jul 2026, 01:30')
    expect(within(winter).getByRole('link', { name: 'ORD-0008' })).toHaveAttribute('href', '/admin/orders/8')
    expect(winter).toHaveTextContent('Demo Customer')
    expect(winter).toHaveTextContent('customer@store.local')
    expect(winter).toHaveTextContent('Pending')
    expect(summer).toHaveTextContent('Shipped')
    expect(summer).toHaveTextContent(/EGP\s?1,250\.50/)
  })

  it('sends the filters with the Cairo days as the UTC range', async () => {
    const seen = captureOrdersQuery()
    render(await page({ status: 'Shipped', search: 'mona@', from: '2026-07-01', to: '2026-07-02' }))
    expect(Object.fromEntries(seen.params!)).toEqual({
      status: 'Shipped',
      search: 'mona@',
      from: '2026-06-30T21:00:00.000Z',
      to: '2026-07-02T21:00:00.000Z',
      page: '1',
      pageSize: '20',
    })
    expect(orderNumbers()).toEqual(['ORD-0009'])
    expect(screen.getByRole('status')).toHaveTextContent('1 order')
    expect(screen.getByLabelText('Status')).toHaveValue('Shipped')
    expect(screen.getByLabelText('Search')).toHaveValue('mona@')
    expect(screen.getByLabelText('Placed from')).toHaveValue('2026-07-01')
    expect(screen.getByLabelText('Placed to')).toHaveValue('2026-07-02')
  })

  it('keeps the valid filters when one is wrong', async () => {
    const seen = captureOrdersQuery()
    render(await page({ status: 'Refunded', search: 'ORD-0008', page: 'x' }))
    expect(Object.fromEntries(seen.params!)).toEqual({ search: 'ORD-0008', page: '1', pageSize: '20' })
    expect(screen.getByLabelText('Status')).toHaveValue('')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('ignores a reversed date range and says so', async () => {
    const seen = captureOrdersQuery()
    render(await page({ status: 'Pending', from: '2026-12-02', to: '2026-12-01' }))
    expect(Object.fromEntries(seen.params!)).toEqual({ status: 'Pending', page: '1', pageSize: '20' })
    expect(screen.getByRole('alert')).toHaveTextContent('The start date must be on or before the end date. The dates were ignored.')
    expect(screen.getByLabelText('Placed from')).toHaveValue('')
  })

  it('says when nothing matches', async () => {
    render(await page({ search: 'nobody@nowhere' }))
    expect(screen.getByText('No orders match these filters.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('pages with links that keep the filters', async () => {
    setAdminOrders(
      Array.from({ length: 21 }, (_, i) =>
        adminOrder({ id: i + 1, orderNumber: `ORD-${String(i + 1).padStart(4, '0')}`, createdAt: `2026-11-${String(i + 1).padStart(2, '0')}T09:00:00Z` }),
      ),
    )
    render(await page({ status: 'Pending', page: '2' }))
    expect(orderNumbers()).toEqual(['ORD-0001'])
    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute('href', '/admin/orders?status=Pending')
  })

  it('ends a session the API no longer accepts and comes back to the same list', async () => {
    server.use(http.get(`${API}/api/admin/orders`, () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(page({ status: 'Pending' }))).resolves.toBe('/auth/session-ended?returnUrl=%2Fadmin%2Forders%3Fstatus%3DPending')
  })

  it('lets other API errors reach the error page', async () => {
    server.use(http.get(`${API}/api/admin/orders`, () => apiError(500, 'internalError', 'Unexpected error.')))
    await expect(page()).rejects.toMatchObject({ code: 'internalError' })
  })
})

describe('admin orders page in Arabic', () => {
  beforeEach(() => jar.set('locale', 'ar'))

  it('shows the title, count and table in Arabic', async () => {
    expect((await generateMetadata()).title).toBe('الطلبات')
    renderWithI18n(await page(), 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'الطلبات' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('طلبين')
    expect(screen.getByRole('table', { name: 'الطلبات' })).toBeInTheDocument()
  })

  it('explains reversed dates and an empty result in Arabic', async () => {
    setAdminOrders([])
    renderWithI18n(await page({ from: '2026-04-10', to: '2026-04-01' }), 'ar')
    expect(screen.getByRole('alert')).toHaveTextContent(`${ar.admin.dateRange.reversed} علشان كده التواريخ اتجاهلت.`)
    expect(screen.getByRole('status')).toHaveTextContent('مفيش طلبات')
    expect(screen.getByText('مفيش طلبات بالفلاتر دي.')).toBeInTheDocument()
  })
})
