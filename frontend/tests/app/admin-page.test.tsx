import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AdminDashboardPage, { generateMetadata } from '@/app/admin/page'
import { ar } from '@/i18n/dictionaries/ar'
import { formatMoney } from '@/lib/format/money'
import { writeSession } from '@/lib/auth/cookies'
import { REVERSED_MESSAGE } from '@/lib/admin/dashboard/range'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'

// Access (visitor → login, customer → not allowed) is the admin layout's job: tests/app/admin-layout.test.tsx.

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const API = 'http://api.test'
const page = (query: Record<string, string> = {}) => AdminDashboardPage({ searchParams: Promise.resolve(query) })

function captureDashboardQuery() {
  const seen: { from?: string | null; to?: string | null } = {}
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (url.pathname === '/api/admin/dashboard') Object.assign(seen, { from: url.searchParams.get('from'), to: url.searchParams.get('to') })
  })
  return seen
}

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
  // 3 Dec 2026, 10:00 in Cairo.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-03T08:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
  server.events.removeAllListeners()
})

describe('admin dashboard page in Arabic', () => {
  beforeEach(() => jar.set('locale', 'ar'))

  it('shows the title, figures and lists in Arabic, keeping product data as entered', async () => {
    renderWithI18n(await page(), 'ar')
    expect((await generateMetadata()).title).toBe('الرئيسية')
    expect(screen.getByRole('heading', { level: 1, name: 'الرئيسية' })).toBeInTheDocument()
    expect(screen.getByText('الإيرادات').nextSibling?.textContent).toBe(formatMoney(5200, 'ar'))
    expect(screen.getByRole('link', { name: 'مستني التأكيد، طلبين' })).toBeInTheDocument()
    const bestSellers = screen.getByRole('region', { name: 'الأكتر مبيعًا' })
    expect(bestSellers).toHaveTextContent('Classic Cotton T-Shirt')
    expect(bestSellers).toHaveTextContent('اتباع')
    expect(screen.getByRole('region', { name: 'مخزون قليل' })).toHaveTextContent('فاضل')
  })

  it('explains a reversed range in Arabic', async () => {
    renderWithI18n(await page({ from: '2026-12-10', to: '2026-12-01' }), 'ar')
    expect(screen.getByRole('alert')).toHaveTextContent(ar.admin.dateRange.reversed)
  })

  it('shows empty lists in Arabic', async () => {
    server.use(
      http.get(`${API}/api/admin/dashboard`, () =>
        HttpResponse.json({
          from: '2026-11-03T22:00:00Z',
          to: '2026-12-03T22:00:00Z',
          totalRevenue: 0,
          totalOrders: 0,
          ordersByStatus: { pending: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0 },
          bestSellers: [],
          lowStockVariants: [],
        }),
      ),
    )
    renderWithI18n(await page(), 'ar')
    expect(screen.getByText('مفيش مبيعات في الفترة دي.')).toBeInTheDocument()
    expect(screen.getByText('مفيش أنواع مخزونها قليل.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'اتلغى، مفيش طلبات' })).toBeInTheDocument()
  })
})

describe('admin dashboard page (US1)', () => {
  it('asks the API for the last 30 Cairo days as a UTC range and shows the figures (AC 1)', async () => {
    const seen = captureDashboardQuery()
    render(await page())
    expect((await generateMetadata()).title).toBe('Dashboard')
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(seen).toEqual({ from: '2026-11-03T22:00:00.000Z', to: '2026-12-03T22:00:00.000Z' })
    expect(screen.getByLabelText('From')).toHaveValue('2026-11-04')
    expect(screen.getByLabelText('To')).toHaveValue('2026-12-03')
    expect(screen.getByText('Revenue').nextSibling).toHaveTextContent(/EGP.5,200\.00/)
    expect(screen.getByRole('link', { name: 'Pending: 2 orders' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Best sellers' })).toHaveTextContent('Classic Cotton T-Shirt')
    expect(screen.getByRole('region', { name: 'Low stock' })).toHaveTextContent('MTS-001-BLK-M')
  })

  it('uses the range in the address (summer dates, UTC+3)', async () => {
    const seen = captureDashboardQuery()
    render(await page({ from: '2026-07-01', to: '2026-07-31' }))
    expect(seen).toEqual({ from: '2026-06-30T21:00:00.000Z', to: '2026-07-31T21:00:00.000Z' })
    expect(screen.getByLabelText('From')).toHaveValue('2026-07-01')
  })

  it('explains a reversed range and does not ask the API (US1-3)', async () => {
    render(await page({ from: '2026-12-10', to: '2026-12-01' }))
    expect(callCount('GET /api/admin/dashboard')).toBe(0)
    expect(screen.getByRole('alert')).toHaveTextContent(REVERSED_MESSAGE)
    expect(screen.getByLabelText('From')).toHaveAccessibleDescription(REVERSED_MESSAGE)
    expect(screen.queryByText('Revenue')).not.toBeInTheDocument()
  })

  it('shows empty best sellers and low stock plainly', async () => {
    server.use(
      http.get(`${API}/api/admin/dashboard`, () =>
        HttpResponse.json({
          from: '2026-11-03T22:00:00Z',
          to: '2026-12-03T22:00:00Z',
          totalRevenue: 0,
          totalOrders: 0,
          ordersByStatus: { pending: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0 },
          bestSellers: [],
          lowStockVariants: [],
        }),
      ),
    )
    render(await page())
    expect(screen.getByText('No sales in this range.')).toBeInTheDocument()
    expect(screen.getByText('No low-stock variants.')).toBeInTheDocument()
  })

  it('ends a session the API no longer accepts and comes back to the dashboard', async () => {
    server.use(http.get(`${API}/api/admin/dashboard`, () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(page())).resolves.toBe('/auth/session-ended?returnUrl=%2Fadmin')
  })

  it('lets other API errors reach the error page', async () => {
    server.use(http.get(`${API}/api/admin/dashboard`, () => apiError(500, 'internalError', 'Unexpected error.')))
    await expect(page()).rejects.toMatchObject({ code: 'internalError' })
  })
})
