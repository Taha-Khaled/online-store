import { act, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { GuestCartCount } from '@/components/layout/guest-cart-count'
import { addToGuestCart, clearGuestCart, GUEST_CART_KEY, setGuestQuantity } from '@/lib/cart/guest-cart-store'
import { renderWithI18n } from '../../helpers/i18n'

const top = { variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }

beforeEach(() => {
  localStorage.clear()
  clearGuestCart()
})

describe('GuestCartCount', () => {
  it('renders 0 on the server, so the first render matches before the browser count appears', () => {
    addToGuestCart(top, 5)
    expect(renderToString(<GuestCartCount />)).toContain('aria-label="Cart, 0 items"')
  })

  it('follows the guest cart at once (AC 1)', () => {
    render(<GuestCartCount />)
    expect(screen.getByRole('link', { name: 'Cart, 0 items' })).toBeInTheDocument()
    act(() => {
      addToGuestCart(top, 5)
    })
    expect(screen.getByRole('link', { name: 'Cart, 2 items' })).toHaveTextContent('2')
    act(() => setGuestQuantity(902, 4))
    expect(screen.getByRole('link', { name: 'Cart, 4 items' })).toBeInTheDocument()
  })

  it('names the guest count in Arabic', () => {
    addToGuestCart(top, 5)
    renderWithI18n(<GuestCartCount />, 'ar')
    expect(screen.getByRole('link', { name: 'السلة، قطعتين' })).toHaveTextContent('2')
  })

  it('follows another tab (AC 2)', () => {
    render(<GuestCartCount />)
    act(() => {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify({ lines: [{ ...top, quantity: 3 }] }))
      window.dispatchEvent(new StorageEvent('storage', { key: GUEST_CART_KEY }))
    })
    expect(screen.getByRole('link', { name: 'Cart, 3 items' })).toBeInTheDocument()
  })
})
