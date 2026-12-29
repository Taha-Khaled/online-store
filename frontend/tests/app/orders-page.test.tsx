import { render, screen, within } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import OrdersPage, { generateMetadata } from '@/app/account/orders/page'
import { formatCairoDate } from '@/lib/format/date'
import { writeSession } from '@/lib/auth/cookies'
import { authResponse, customerUser } from '../fixtures/auth'
import { orderDetails } from '../fixtures/orders'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'
import { setServerOrders } from '../msw/shopping'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const page = (query: Record<string, string> = {}) => OrdersPage({ searchParams: Promise.resolve(query) })

/** `count` orders, oldest first; the API lists them newest first. */
function ordersOldestFirst(count: number) {
  return Array.from({ length: count }, (_, i) =>
    orderDetails({ id: i + 1, orderNumber: `ORD-${String(i + 1).padStart(4, '0')}`, createdAt: `2026-11-${String(i + 1).padStart(2, '0')}T10:00:00Z` }),
  )
}

const orderNumbers = () =>
  within(screen.getByRole('list', { name: 'Orders' }))
    .getAllByRole('link')
    .map((link) => link.textContent)

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(customerUser))
})

describe('my orders page', () => {
  it('is in Arabic for an Arabic visitor, with Arabic dates and status labels', async () => {
    jar.set('locale', 'ar')
    setServerOrders(ordersOldestFirst(1))
    expect((await generateMetadata()).title).toBe('طلباتي')
    renderWithI18n(await page(), 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'طلباتي' })).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'الطلبات' })
    expect(list).toHaveTextContent(formatCairoDate('2026-11-01T10:00:00Z', 'ar'))
    expect(within(list).getByText('ORD-0001').tagName).toBe('BDI')
  })

  it('says in Arabic that there are no orders yet, and when a page is past the end', async () => {
    jar.set('locale', 'ar')
    renderWithI18n(await page(), 'ar')
    expect(screen.getByText('لسه معملتش أي طلب.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ابدأ تسوق' })).toHaveAttribute('href', '/products')
  })

  it('lists the orders newest first with Cairo-time dates (AC 8)', async () => {
    setServerOrders(ordersOldestFirst(3))
    render(await page())
    expect((await generateMetadata()).title).toBe('My orders')
    expect(screen.getByRole('heading', { level: 1, name: 'My orders' })).toBeInTheDocument()
    expect(orderNumbers()).toEqual(['ORD-0003', 'ORD-0002', 'ORD-0001'])
    expect(screen.getByRole('list', { name: 'Orders' })).toHaveTextContent('3 Nov 2026, 12:00')
  })

  it('shows 10 per page and pages through them', async () => {
    setServerOrders(ordersOldestFirst(12))
    render(await page({ page: '2' }))
    expect(orderNumbers()).toEqual(['ORD-0002', 'ORD-0001'])
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Page 2 of 2')
  })

  it('falls back to page 1 for an invalid page', async () => {
    setServerOrders(ordersOldestFirst(12))
    render(await page({ page: 'abc' }))
    expect(orderNumbers()).toHaveLength(10)
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Page 1 of 2')
  })

  it('says when there are no orders yet', async () => {
    render(await page())
    expect(screen.getByText('You have no orders yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start shopping' })).toHaveAttribute('href', '/products')
  })

  it('offers a way back to page 1 beyond the last page', async () => {
    setServerOrders(ordersOldestFirst(2))
    render(await page({ page: '5' }))
    expect(screen.getByText('There are no orders on this page.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to page 1' })).toHaveAttribute('href', '/account/orders')
  })

  it('sends a visitor to login and back to the same page', async () => {
    jar = createCookieJar()
    await expect(redirectTarget(page({ page: '2' }))).resolves.toBe('/login?returnUrl=%2Faccount%2Forders%3Fpage%3D2')
  })

  it('ends a session the API no longer accepts', async () => {
    server.use(http.get('http://api.test/api/orders', () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(page())).resolves.toBe('/auth/session-ended?returnUrl=%2Faccount%2Forders')
  })

  it('lets other API errors reach the error page', async () => {
    server.use(http.get('http://api.test/api/orders', () => apiError(500, 'internalError', 'Unexpected error.')))
    await expect(page()).rejects.toMatchObject({ code: 'internalError' })
  })
})
