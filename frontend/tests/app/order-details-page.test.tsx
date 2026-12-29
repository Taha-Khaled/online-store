import { render, screen } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import OrderPage, { generateMetadata } from '@/app/account/orders/[id]/page'
import { formatMoney } from '@/lib/format/money'
import { writeSession } from '@/lib/auth/cookies'
import { authResponse, customerUser } from '../fixtures/auth'
import { pendingOrder } from '../fixtures/orders'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'
import { setServerOrders } from '../msw/shopping'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const page = (id: string, query: Record<string, string> = {}) =>
  OrderPage({ params: Promise.resolve({ id }), searchParams: Promise.resolve(query) })

async function notFoundDigest(promise: Promise<unknown>) {
  await expect(promise).rejects.toMatchObject({ digest: expect.stringContaining('404') })
}

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(customerUser))
  setServerOrders([pendingOrder])
})

describe('order details page', () => {
  it('shows the order with its details', async () => {
    render(await page(String(pendingOrder.id)))
    expect((await generateMetadata()).title).toBe('Order details')
    expect(screen.getByRole('heading', { level: 1, name: 'Order ORD-0009' })).toBeInTheDocument()
    expect(screen.queryByText(/Thank you/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All orders' })).toHaveAttribute('href', '/account/orders')
  })

  it('thanks the customer after checkout, with the total and links onward (AC 6, FR-028)', async () => {
    render(await page(String(pendingOrder.id), { placed: '1' }))
    const thanks = screen.getByRole('status')
    expect(thanks).toHaveTextContent('Thank you! Your order ORD-0009 has been placed.')
    expect(thanks).toHaveTextContent(/You'll pay EGP.650\.00 in cash when it arrives\./)
    expect(screen.getByRole('link', { name: 'Keep shopping' })).toHaveAttribute('href', '/products')
    expect(screen.getByRole('link', { name: 'See all orders' })).toHaveAttribute('href', '/account/orders')
  })

  it('thanks the customer in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    expect((await generateMetadata()).title).toBe('تفاصيل الطلب')
    renderWithI18n(await page(String(pendingOrder.id), { placed: '1' }), 'ar')
    const thanks = screen.getByRole('status')
    expect(thanks).toHaveTextContent('شكرًا! طلبك ORD-0009 اتسجل.')
    expect(screen.getByText(formatMoney(650, 'ar'), { normalizer: (text) => text, selector: 'bdi' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'طلب ORD-0009' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'كل الطلبات' })).toHaveAttribute('href', '/account/orders')
    expect(screen.getByRole('link', { name: 'شوف كل الطلبات' })).toHaveAttribute('href', '/account/orders')
  })

  it('shows no thank-you for any other placed value', async () => {
    render(await page(String(pendingOrder.id), { placed: 'yes' }))
    expect(screen.queryByText(/Thank you/)).not.toBeInTheDocument()
  })

  it.each(['abc', '0', '-1', '2147483648'])('shows 404 for the malformed id %j without calling the API', async (id) => {
    await notFoundDigest(page(id))
    expect(callCount('GET /api/orders/:id')).toBe(0)
  })

  it("shows 404 for an unknown id or another customer's order", async () => {
    await notFoundDigest(page('12345'))
  })

  it('sends a visitor to login and back to the order', async () => {
    jar = createCookieJar()
    await expect(redirectTarget(page('9', { placed: '1' }))).resolves.toBe('/login?returnUrl=%2Faccount%2Forders%2F9')
  })

  it('ends a session the API no longer accepts', async () => {
    server.use(http.get('http://api.test/api/orders/:id', () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(page('9'))).resolves.toBe('/auth/session-ended?returnUrl=%2Faccount%2Forders%2F9')
  })

  it('lets other API errors reach the error page', async () => {
    server.use(http.get('http://api.test/api/orders/:id', () => apiError(500, 'internalError', 'Unexpected error.')))
    await expect(page('9')).rejects.toMatchObject({ code: 'internalError' })
  })
})
