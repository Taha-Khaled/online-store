import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CartSummary } from '@/components/cart/cart-summary'

describe('CartSummary', () => {
  it('shows the guest subtotal and that shipping is added at checkout (AC 1)', () => {
    render(<CartSummary cart={{ subtotal: 600, shipping: null }} />)
    expect(screen.getByText('Subtotal').nextSibling).toHaveTextContent(/EGP.600\.00/)
    expect(screen.getByText('Shipping is added at checkout.')).toBeInTheDocument()
    expect(screen.queryByText('Total')).not.toBeInTheDocument()
  })

  it("shows the customer's shipping fee and total from the API", () => {
    render(<CartSummary cart={{ subtotal: 600, shipping: { fee: 50, total: 650, canCheckout: true } }} />)
    expect(screen.getByText('Shipping').nextSibling).toHaveTextContent(/EGP.50\.00/)
    expect(screen.getByText('Total').nextSibling).toHaveTextContent(/EGP.650\.00/)
    expect(screen.queryByText('Shipping is added at checkout.')).not.toBeInTheDocument()
  })

  it('renders the checkout action it is given', () => {
    render(
      <CartSummary cart={{ subtotal: 0, shipping: null }}>
        <a href="/checkout">Checkout</a>
      </CartSummary>,
    )
    expect(screen.getByRole('link', { name: 'Checkout' })).toBeInTheDocument()
  })
})
