import { render, screen, within } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminOrderPage, { generateMetadata } from '@/app/admin/orders/[id]/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminOrder } from '../fixtures/admin'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { formatCairoDate } from '@/lib/format/date'
import { formatMoney } from '@/lib/format/money'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { setAdminOrders } from '../msw/admin'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('@/lib/admin/orders/actions', () => ({ changeOrderStatusAction: vi.fn() }))

const page = (id: string) => AdminOrderPage({ params: Promise.resolve({ id }) })

async function notFoundDigest(promise: Promise<unknown>) {
  await expect(promise).rejects.toMatchObject({ digest: expect.stringContaining('404') })
}

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
})

describe('admin order details page (US5)', () => {
  it('shows the customer, shipping, snapshot items, EGP totals and Cairo dates (AC 10, AC 11)', async () => {
    setAdminOrders([
      adminOrder({
        status: 'Confirmed',
        createdAt: '2026-07-01T22:30:00Z',
        updatedAt: '2026-11-25T09:00:00Z',
        notes: 'Call before delivery.',
      }),
    ])
    render(await page('8'))
    expect((await generateMetadata()).title).toBe('Order details')
    expect(screen.getByRole('heading', { level: 1, name: 'Order ORD-0008' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← All orders' })).toHaveAttribute('href', '/admin/orders')

    // 22:30 UTC on 1 July is 01:30 on 2 July in Cairo (UTC+3); 09:00 UTC in November is 11:00 (UTC+2).
    expect(screen.getByText('2 Jul 2026, 01:30')).toHaveAttribute('dateTime', '2026-07-01T22:30:00Z')
    expect(screen.getByText('25 Nov 2026, 11:00')).toHaveAttribute('dateTime', '2026-11-25T09:00:00Z')

    const customer = screen.getByRole('region', { name: 'Customer' })
    expect(customer).toHaveTextContent('Demo Customer')
    expect(customer).toHaveTextContent('customer@store.local')
    expect(customer).toHaveTextContent('+201000000000')
    const shipping = screen.getByRole('region', { name: 'Shipping to' })
    expect(shipping).toHaveTextContent('+201000000002')
    expect(shipping).toHaveTextContent('12 Tahrir Street, Downtown')
    expect(shipping).toHaveTextContent('Cairo')
    expect(shipping).toHaveTextContent('Notes: Call before delivery.')

    const items = screen.getByRole('region', { name: 'Items' })
    expect(items).toHaveTextContent('Classic Cotton T-Shirt')
    expect(items).toHaveTextContent('Black / L')
    expect(items).toHaveTextContent(/EGP\s?350\.00 × 2/)
    expect(items).toHaveTextContent(/EGP\s?700\.00/)
    expect(document.body).toHaveTextContent(/EGP\s?750\.00/)

    expect(within(screen.getByRole('region', { name: 'Actions' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Ship', 'Cancel'])
  })

  it('offers no action for a delivered order and leaves out empty notes', async () => {
    setAdminOrders([adminOrder({ status: 'Delivered' })])
    render(await page('8'))
    expect(within(screen.getByRole('region', { name: 'Actions' })).queryAllByRole('button')).toEqual([])
    expect(screen.getByRole('region', { name: 'Shipping to' })).not.toHaveTextContent('Notes')
  })

  it.each(['abc', '0', '-1', '08', '2147483648'])('shows 404 for the malformed id %j without calling the API', async (id) => {
    await notFoundDigest(page(id))
    expect(callCount('GET /api/admin/orders/:id')).toBe(0)
  })

  it('shows 404 for an unknown order', async () => {
    await notFoundDigest(page('12345'))
  })

  it('ends a session the API no longer accepts and comes back to the order', async () => {
    server.use(http.get('http://api.test/api/admin/orders/:id', () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(page('8'))).resolves.toBe('/auth/session-ended?returnUrl=%2Fadmin%2Forders%2F8')
  })
})

describe('admin order details page in Arabic', () => {
  it('shows the order in Arabic, keeping customer data and products as entered', async () => {
    jar.set('locale', 'ar')
    setAdminOrders([adminOrder({ notes: 'Ring twice' })])
    expect((await generateMetadata()).title).toBe('تفاصيل الطلب')
    renderWithI18n(await page('8'), 'ar')
    expect(screen.getByRole('link', { name: '→ كل الطلبات' })).toHaveAttribute('href', '/admin/orders')
    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('طلب ORD-0008')
    expect(within(heading).getByText('ORD-0008').tagName).toBe('BDI')
    expect(screen.getByText('اتعمل في')).toBeInTheDocument()
    expect(screen.getByText('آخر تحديث')).toBeInTheDocument()
    expect(screen.getAllByText(formatCairoDate('2026-11-25T09:00:00Z', 'ar'))).toHaveLength(2)
    const items = screen.getByRole('region', { name: 'المنتجات' })
    expect(within(items).getByText('Classic Cotton T-Shirt').tagName).toBe('BDI')
    expect(items.textContent).toContain(formatMoney(700, 'ar'))
    expect(within(screen.getByRole('region', { name: 'العميل' })).getByText('customer@store.local').tagName).toBe('BDI')
    const shipping = screen.getByRole('region', { name: 'الشحن لـ' })
    expect(within(shipping).getByText('12 Tahrir Street, Downtown').tagName).toBe('BDI')
    expect(within(shipping).getByText('ملاحظات:')).toBeInTheDocument()
    expect(within(shipping).getByText('Ring twice').tagName).toBe('BDI')
    expect(screen.getByRole('button', { name: 'أكد' })).toBeInTheDocument()
  })
})
