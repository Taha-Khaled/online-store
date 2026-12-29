import { render, screen } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CheckoutPage, { generateMetadata } from '@/app/checkout/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse, customerUser } from '../fixtures/auth'
import { cartItem, RIBBED_TOP_WHITE_S, TSHIRT_BLACK_M } from '../fixtures/cart'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'
import { setServerCart } from '../msw/shopping'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const valueOf = (term: string) => screen.getByText(term, { selector: 'dt' }).nextSibling

beforeEach(() => {
  jar = createCookieJar()
})

describe('checkout page', () => {
  it('sends a visitor to login and back to /checkout (AC 5)', async () => {
    await expect(redirectTarget(CheckoutPage())).resolves.toBe('/login?returnUrl=%2Fcheckout')
  })

  it('sends an admin to /admin', async () => {
    writeSession(jar, authResponse(adminUser))
    await expect(redirectTarget(CheckoutPage())).resolves.toBe('/admin')
  })

  it('sends a customer with an empty cart to /cart with a message (AC 11)', async () => {
    writeSession(jar, authResponse(customerUser))
    await expect(redirectTarget(CheckoutPage())).resolves.toBe('/cart?notice=empty')
  })

  it('sends a cart that cannot be checked out to /cart with a message (FR-024)', async () => {
    writeSession(jar, authResponse(customerUser))
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2), cartItem(TSHIRT_BLACK_M, 2)])
    await expect(redirectTarget(CheckoutPage())).resolves.toBe('/cart?notice=unavailable')
  })

  it('ends a session the API no longer accepts and comes back to /checkout', async () => {
    writeSession(jar, authResponse(customerUser))
    server.use(http.get('http://api.test/api/cart', () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(CheckoutPage())).resolves.toBe('/auth/session-ended?returnUrl=%2Fcheckout')
  })

  it('shows the read-only order, 600 + 50 = 650, and the form with the name prefilled (FR-025)', async () => {
    writeSession(jar, authResponse(customerUser))
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2)])
    render(await CheckoutPage())
    expect((await generateMetadata()).title).toBe('Checkout')
    expect(screen.getByRole('heading', { level: 1, name: 'Checkout' })).toBeInTheDocument()
    expect(screen.getByText('Basic Ribbed Top')).toBeInTheDocument()
    expect(screen.getByText('Quantity: 2')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument()
    expect(valueOf('Subtotal')).toHaveTextContent(/EGP.600\.00/)
    expect(valueOf('Shipping')).toHaveTextContent(/EGP.50\.00/)
    expect(valueOf('Total')).toHaveTextContent(/EGP.650\.00/)
    expect(screen.getByLabelText('Full name')).toHaveValue('Demo Customer')
    expect(screen.getByText('Payment: cash on delivery. You pay when your order arrives.')).toBeInTheDocument()
  })

  it('is in Arabic for an Arabic visitor', async () => {
    jar.set('locale', 'ar')
    writeSession(jar, authResponse(customerUser))
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2)])
    expect((await generateMetadata()).title).toBe('إتمام الطلب')
    renderWithI18n(await CheckoutPage(), 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'إتمام الطلب' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'طلبك' })).toBeInTheDocument()
    expect(screen.getByLabelText('الاسم بالكامل')).toHaveValue('Demo Customer')
    expect(screen.getByRole('button', { name: 'أكد الطلب' })).toBeInTheDocument()
  })
})
