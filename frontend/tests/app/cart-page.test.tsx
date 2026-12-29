import { render, screen } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CartPage, { generateMetadata } from '@/app/(store)/cart/page'
import { formatMoney } from '@/lib/format/money'
import { writeSession } from '@/lib/auth/cookies'
import { addToGuestCart, clearGuestCart } from '@/lib/cart/guest-cart-store'
import { adminUser, authResponse, customerUser } from '../fixtures/auth'
import { cartItem, RIBBED_TOP_WHITE_S, TSHIRT_BLACK_M } from '../fixtures/cart'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'
import { setServerCart } from '../msw/shopping'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const page = (params: Record<string, string> = {}) => CartPage({ searchParams: Promise.resolve(params) })

const valueOf = (term: string) => screen.getByText(term).nextSibling

beforeEach(() => {
  jar = createCookieJar()
  localStorage.clear()
  clearGuestCart()
})

describe('cart page', () => {
  it('is titled "Your cart"', async () => {
    expect((await generateMetadata()).title).toBe('Your cart')
    render(await page())
    expect(screen.getByRole('heading', { level: 1, name: 'Your cart' })).toBeInTheDocument()
  })

  it("shows a visitor the browser's guest cart", async () => {
    addToGuestCart({ variantId: RIBBED_TOP_WHITE_S, slug: 'basic-ribbed-top', quantity: 2 }, 5)
    render(await page())
    expect(await screen.findByRole('link', { name: 'Basic Ribbed Top' })).toBeInTheDocument()
    expect(callCount('GET /api/cart')).toBe(0)
  })

  it.each([
    ['empty', 'Your cart is empty.'],
    ['unavailable', 'Some items in your cart need your attention before checkout.'],
  ])('shows the "%s" message from a redirect (FR-018)', async (notice, message) => {
    render(await page({ notice }))
    expect(screen.getByRole('status')).toHaveTextContent(message)
  })

  it('ignores an unknown notice', async () => {
    render(await page({ notice: 'hello' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it("shows a customer the server cart with the API's totals, never the guest cart (FR-002)", async () => {
    writeSession(jar, authResponse(customerUser))
    addToGuestCart({ variantId: TSHIRT_BLACK_M, slug: 'classic-cotton-t-shirt', quantity: 1 }, 1)
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2)])
    render(await page())
    expect(screen.getByRole('link', { name: 'Basic Ribbed Top' })).toBeInTheDocument()
    expect(screen.queryByText('Classic Cotton T-Shirt')).not.toBeInTheDocument()
    expect(valueOf('Subtotal')).toHaveTextContent(/EGP.600\.00/)
    expect(valueOf('Shipping')).toHaveTextContent(/EGP.50\.00/)
    expect(valueOf('Total')).toHaveTextContent(/EGP.650\.00/)
    expect(screen.getByRole('link', { name: 'Checkout' })).toHaveAttribute('href', '/checkout')
    expect(screen.getByRole('button', { name: 'Remove Basic Ribbed Top' })).toBeInTheDocument()
  })

  it('is in Arabic for an Arabic visitor, with the totals in Arabic digits', async () => {
    jar.set('locale', 'ar')
    writeSession(jar, authResponse(customerUser))
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2)])
    expect((await generateMetadata()).title).toBe('سلتك')
    renderWithI18n(await page({ notice: 'unavailable' }), 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'سلتك' })).toBeInTheDocument()
    expect(screen.getByText('فيه منتجات في سلتك محتاجة تراجعها قبل ما تكمل الطلب.')).toHaveAttribute('role', 'status')
    expect(valueOf('المجموع')?.textContent).toBe(formatMoney(600, 'ar'))
    expect(valueOf('الإجمالي')?.textContent).toBe(formatMoney(650, 'ar'))
    expect(screen.getByRole('link', { name: 'كمل الطلب' })).toHaveAttribute('href', '/checkout')
    expect(screen.getByRole('button', { name: 'حذف Basic Ribbed Top' })).toBeInTheDocument()
  })

  it("shows a customer's empty server cart", async () => {
    writeSession(jar, authResponse(customerUser))
    render(await page())
    expect(screen.getByText("There's nothing in your cart yet.")).toBeInTheDocument()
  })

  it('ends a session the API no longer accepts and comes back to /cart', async () => {
    writeSession(jar, authResponse(customerUser))
    server.use(http.get('http://api.test/api/cart', () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(page())).resolves.toBe('/auth/session-ended?returnUrl=%2Fcart')
  })

  it('lets other API errors reach the error page', async () => {
    writeSession(jar, authResponse(customerUser))
    server.use(http.get('http://api.test/api/cart', () => apiError(500, 'internalError', 'Unexpected error.')))
    await expect(page()).rejects.toMatchObject({ code: 'internalError' })
  })

  it('sends an admin to /admin (FR-003)', async () => {
    writeSession(jar, authResponse(adminUser))
    await expect(redirectTarget(page())).resolves.toBe('/admin')
  })
})
