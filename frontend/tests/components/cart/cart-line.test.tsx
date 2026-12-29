import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CartLine } from '@/components/cart/cart-line'
import { formatMoney } from '@/lib/format/money'
import type { CartLineView } from '@/lib/cart/cart-view'
import { lineView, unavailableLineView } from '../../fixtures/cart'
import { renderWithI18n } from '../../helpers/i18n'

function renderLine(line: CartLineView, handlers: { onQuantityChange?: (q: number) => void; onRemove?: () => void } = {}, pending = false) {
  return render(
    <ul>
      <CartLine line={line} pending={pending} {...handlers} />
    </ul>,
  )
}

const editable = () => ({ onQuantityChange: vi.fn(), onRemove: vi.fn() })

describe('CartLine', () => {
  it('shows image, name linking to the product, color/size, price and line total', () => {
    renderLine(lineView())
    expect(screen.getByRole('link', { name: 'Basic Ribbed Top' })).toHaveAttribute('href', '/products/basic-ribbed-top')
    expect(screen.getByText('White / S')).toBeInTheDocument()
    expect(screen.getByText(/EGP.300\.00/)).toBeInTheDocument()
    expect(screen.getByText(/EGP.600\.00/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Basic Ribbed Top – White' })).toBeInTheDocument()
  })

  it('changes the quantity within 1 and maxQuantity', async () => {
    const handlers = editable()
    renderLine(lineView({ quantity: 2, maxQuantity: 5 }), handlers)
    await userEvent.click(screen.getByRole('button', { name: 'Increase quantity of Basic Ribbed Top' }))
    await userEvent.click(screen.getByRole('button', { name: 'Decrease quantity of Basic Ribbed Top' }))
    expect(handlers.onQuantityChange.mock.calls).toEqual([[3], [1]])
  })

  it('disables "−" at 1 and "+" at the maximum', () => {
    renderLine(lineView({ quantity: 1, maxQuantity: 1 }), editable())
    expect(screen.getByRole('button', { name: /Decrease/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Increase/ })).toBeDisabled()
  })

  it('lets a reduced line only go down, and says how many are left', () => {
    renderLine(lineView({ quantity: 3, maxQuantity: 1, status: 'quantityReduced' }), editable())
    expect(screen.getByText('Only 1 left — lower the quantity.')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Quantity of Basic Ribbed Top' })).toHaveTextContent('3')
    expect(screen.getByRole('button', { name: /Increase/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Decrease/ })).toBeEnabled()
  })

  it.each([
    ['outOfStock', 'This item is out of stock.'],
    ['unavailable', 'This item is no longer available.'],
  ] as const)('offers only removal for a %s line', async (status, message) => {
    const handlers = editable()
    renderLine(lineView({ status, maxQuantity: 0 }), handlers)
    expect(screen.getByText(message)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /Quantity/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remove Basic Ribbed Top' }))
    expect(handlers.onRemove).toHaveBeenCalledOnce()
  })

  it('shows an unavailable guest line with no product details', () => {
    renderLine(unavailableLineView(), editable())
    expect(screen.getByText('Unavailable item')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByText(/EGP/)).not.toBeInTheDocument()
    expect(screen.queryByText(' / ')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove Unavailable item' })).toBeInTheDocument()
  })

  it('is read-only without callbacks', () => {
    renderLine(lineView())
    expect(screen.getByText('Quantity: 2')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('disables its controls while pending', () => {
    renderLine(lineView({ quantity: 2 }), editable(), true)
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled()
  })
})

describe('CartLine in Arabic', () => {
  const renderAr = (line: CartLineView, handlers: { onQuantityChange?: (q: number) => void; onRemove?: () => void } = {}) =>
    renderWithI18n(
      <ul>
        <CartLine line={line} {...handlers} />
      </ul>,
      'ar',
    )

  it('labels the controls in Arabic, keeps the product name as entered and shows Arabic prices', () => {
    renderAr(lineView({ quantity: 2, maxQuantity: 5 }), editable())
    expect(screen.getByRole('group', { name: 'كمية Basic Ribbed Top' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'زود كمية Basic Ribbed Top' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'قلل كمية Basic Ribbed Top' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'حذف Basic Ribbed Top' })).toHaveTextContent('حذف')
    expect(screen.getByText(formatMoney(300, 'ar'), { normalizer: (text) => text })).toBeInTheDocument()
    expect(screen.getByText('Basic Ribbed Top').tagName).toBe('BDI')
  })

  it.each([
    ['quantityReduced', 1, 'فاضل 1 بس — قلل الكمية.'],
    ['outOfStock', 0, 'المنتج ده خلص.'],
    ['unavailable', 0, 'المنتج ده مبقاش متاح.'],
  ] as const)('explains a %s line in Arabic', (status, maxQuantity, message) => {
    renderAr(lineView({ status, quantity: 3, maxQuantity }), editable())
    expect(screen.getByText(message)).toBeInTheDocument()
  })

  it('names an unavailable item and the read-only quantity in Arabic', () => {
    renderAr(unavailableLineView())
    expect(screen.getByText('منتج مش متاح')).toBeInTheDocument()
    expect(screen.getByText(/^الكمية: /)).toBeInTheDocument()
  })
})
