import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CartSummary } from '@/components/cart/cart-summary'
import { formatMoney } from '@/lib/format/money'
import { renderWithI18n } from '../../helpers/i18n'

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

describe('CartSummary in Arabic', () => {
  const money = (amount: number) => formatMoney(amount, 'ar')

  it('shows the guest subtotal and the shipping note in Arabic', () => {
    renderWithI18n(<CartSummary cart={{ subtotal: 600, shipping: null }} />, 'ar')
    expect(screen.getByRole('region', { name: 'ملخص الطلب' })).toBeInTheDocument()
    expect(screen.getByText('المجموع').nextSibling?.textContent).toBe(money(600))
    expect(screen.getByText('مصاريف الشحن بتتضاف لما تكمل الطلب.')).toBeInTheDocument()
  })

  it("shows the customer's shipping and total in Arabic, aligned to the end", () => {
    renderWithI18n(<CartSummary cart={{ subtotal: 600, shipping: { fee: 50, total: 650, canCheckout: true } }} />, 'ar')
    expect(screen.getByText('الشحن').nextSibling?.textContent).toBe(money(50))
    expect(screen.getByText('الإجمالي').nextSibling?.textContent).toBe(money(650))
    expect(screen.getByText('الإجمالي').nextSibling).toHaveClass('text-end')
  })
})
