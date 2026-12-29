import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GuestCartView } from '@/components/cart/guest-cart-view'
import { addToGuestCart, clearGuestCart, readGuestCart } from '@/lib/cart/guest-cart-store'
import { RIBBED_TOP_WHITE_S, TSHIRT_BLACK_M } from '../../fixtures/cart'
import { createCookieJar } from '../../helpers/cookie-jar'
import { renderWithI18n } from '../../helpers/i18n'
import { server } from '../../msw/server'

vi.mock('next/headers', () => ({ cookies: async () => createCookieJar() }))

const TOP = { variantId: RIBBED_TOP_WHITE_S, slug: 'basic-ribbed-top', quantity: 2 }
const TEE = { variantId: TSHIRT_BLACK_M, slug: 'classic-cotton-t-shirt', quantity: 1 }

const summary = () => screen.getByRole('region', { name: 'Order summary' })

beforeEach(() => {
  localStorage.clear()
  clearGuestCart()
})

describe('GuestCartView', () => {
  it('shows an empty cart with a way back to the products (FR-017)', () => {
    render(<GuestCartView />)
    expect(screen.getByText("There's nothing in your cart yet.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Keep shopping' })).toHaveAttribute('href', '/products')
  })

  it('shows the resolved line, a subtotal of 600 and the shipping note (AC 1)', async () => {
    addToGuestCart(TOP, 5)
    render(<GuestCartView />)
    expect(await screen.findByRole('link', { name: 'Basic Ribbed Top' })).toBeInTheDocument()
    expect(screen.getByText('White / S')).toBeInTheDocument()
    expect(within(summary()).getByText('Subtotal').nextSibling).toHaveTextContent(/EGP.600\.00/)
    expect(within(summary()).getByText('Shipping is added at checkout.')).toBeInTheDocument()
  })

  it('sends a visitor to log in before checkout, coming back to /checkout (FR-016)', async () => {
    addToGuestCart(TOP, 5)
    render(<GuestCartView />)
    expect(await screen.findByRole('link', { name: 'Log in to check out' })).toHaveAttribute(
      'href',
      '/login?returnUrl=%2Fcheckout',
    )
  })

  it('saves a quantity change in the browser and shows the new total', async () => {
    addToGuestCart(TOP, 5)
    render(<GuestCartView />)
    await userEvent.click(await screen.findByRole('button', { name: 'Increase quantity of Basic Ribbed Top' }))
    expect(readGuestCart()).toEqual([{ ...TOP, quantity: 3 }])
    expect(await within(summary()).findByText(/EGP.900\.00/)).toBeInTheDocument()
  })

  it('removes a line', async () => {
    addToGuestCart(TOP, 5)
    addToGuestCart(TEE, 1)
    render(<GuestCartView />)
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Classic Cotton T-Shirt' }))
    expect(readGuestCart()).toEqual([TOP])
    expect(await screen.findByRole('link', { name: 'Basic Ribbed Top' })).toBeInTheDocument()
  })

  it('clears the cart after the visitor confirms (FR-014)', async () => {
    addToGuestCart(TOP, 5)
    render(<GuestCartView />)
    await userEvent.click(await screen.findByRole('button', { name: 'Clear cart' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Clear cart' }))
    expect(readGuestCart()).toEqual([])
    expect(screen.getByText("There's nothing in your cart yet.")).toBeInTheDocument()
  })

  it('shows a line for a product that is no longer sold, which can be removed', async () => {
    addToGuestCart({ variantId: 5, slug: 'retired-product', quantity: 1 }, 5)
    render(<GuestCartView />)
    expect(await screen.findByText('Unavailable item')).toBeInTheDocument()
    expect(screen.getByText('This item is no longer available.')).toBeInTheDocument()
    expect(within(summary()).getByText('Subtotal').nextSibling).toHaveTextContent(/EGP.0\.00/)
  })

  it('shows an error with a way to clear the cart when it cannot be resolved', async () => {
    server.use(http.get('http://api.test/api/products/:slug', () => HttpResponse.json({}, { status: 500 })))
    addToGuestCart(TOP, 5)
    render(<GuestCartView />)
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load your cart.")
    await userEvent.click(screen.getByRole('button', { name: 'Clear cart' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Clear cart' }))
    expect(readGuestCart()).toEqual([])
  })
})

describe('GuestCartView in Arabic', () => {
  it('shows an empty cart in Arabic', () => {
    renderWithI18n(<GuestCartView />, 'ar')
    expect(screen.getByText('السلة فاضية لسه.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'كمل تسوق' })).toHaveAttribute('href', '/products')
  })

  it('sends a visitor to log in before checkout, in Arabic', async () => {
    addToGuestCart(TOP, 5)
    renderWithI18n(<GuestCartView />, 'ar')
    expect(await screen.findByRole('link', { name: 'سجل دخول عشان تكمل الطلب' })).toHaveAttribute('href', '/login?returnUrl=%2Fcheckout')
    expect(screen.getByRole('region', { name: 'ملخص الطلب' })).toBeInTheDocument()
  })

  it('says in Arabic when the cart cannot be loaded', async () => {
    server.use(http.get('http://api.test/api/products/:slug', () => HttpResponse.json({}, { status: 500 })))
    addToGuestCart(TOP, 5)
    renderWithI18n(<GuestCartView />, 'ar')
    expect(await screen.findByRole('alert')).toHaveTextContent('معرفناش نحمل سلتك. جرب تاني، أو فضيها وابدأ من الأول.')
  })
})
