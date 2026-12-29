import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { CartSlot } from '@/components/layout/cart-slot'
import { addToGuestCart, clearGuestCart } from '@/lib/cart/guest-cart-store'
import { renderWithI18n } from '../../helpers/i18n'

beforeEach(() => {
  localStorage.clear()
  clearGuestCart()
})

describe('CartSlot', () => {
  it("shows a customer's count from the server cart, linking to /cart", () => {
    render(<CartSlot cart={{ mode: 'customer', count: 2 }} />)
    const link = screen.getByRole('link', { name: 'Cart, 2 items' })
    expect(link).toHaveAttribute('href', '/cart')
    expect(link).toHaveTextContent('2')
  })

  it('uses the singular for one item and hides a zero badge', () => {
    const { rerender } = render(<CartSlot cart={{ mode: 'customer', count: 1 }} />)
    expect(screen.getByRole('link', { name: 'Cart, 1 item' })).toBeInTheDocument()
    rerender(<CartSlot cart={{ mode: 'customer', count: 0 }} />)
    expect(screen.getByRole('link', { name: 'Cart, 0 items' })).toHaveTextContent('')
  })

  it('shows the link without a number when the count could not be read', () => {
    render(<CartSlot cart={{ mode: 'customer', count: null }} />)
    expect(screen.getByRole('link', { name: 'Cart' })).toHaveTextContent('')
  })

  it("shows a visitor the guest cart's count", () => {
    addToGuestCart({ variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }, 5)
    render(<CartSlot cart={{ mode: 'guest' }} />)
    expect(screen.getByRole('link', { name: 'Cart, 2 items' })).toBeInTheDocument()
  })

  it.each([
    [0, 'السلة، فاضية'],
    [1, 'السلة، قطعة واحدة'],
    [2, 'السلة، قطعتين'],
    [3, 'السلة، 3 قطع'],
    [11, 'السلة، 11 قطعة'],
  ])('names %i units with the Arabic plural', (count, name) => {
    renderWithI18n(<CartSlot cart={{ mode: 'customer', count }} />, 'ar')
    expect(screen.getByRole('link', { name })).toBeInTheDocument()
  })

  it('says just the cart in Arabic when the count is unknown', () => {
    renderWithI18n(<CartSlot cart={{ mode: 'customer', count: null }} />, 'ar')
    expect(screen.getByRole('link', { name: 'السلة' })).toBeInTheDocument()
  })

  it('renders nothing for an admin', () => {
    const { container } = render(<CartSlot cart={{ mode: 'none' }} />)
    expect(container).toBeEmptyDOMElement()
  })
})
