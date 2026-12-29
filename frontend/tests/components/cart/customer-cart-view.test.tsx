import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CustomerCartView } from '@/components/cart/customer-cart-view'
import { clearCartAction, removeCartItemAction, updateCartItemAction } from '@/lib/cart/actions'
import { fromServerCart } from '@/lib/cart/cart-view'
import { cartItem, cartOf, RIBBED_TOP_WHITE_S, TSHIRT_BLACK_M } from '../../fixtures/cart'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('@/lib/cart/actions', () => ({
  updateCartItemAction: vi.fn(),
  removeCartItemAction: vi.fn(),
  clearCartAction: vi.fn(),
}))

const top = cartItem(RIBBED_TOP_WHITE_S, 2)
const tee = cartItem(TSHIRT_BLACK_M, 2)
const view = (...items: ReturnType<typeof cartItem>[]) => fromServerCart(cartOf(items), 'http://api.test')

beforeEach(() => {
  vi.mocked(updateCartItemAction).mockReset().mockResolvedValue({ ok: true })
  vi.mocked(removeCartItemAction).mockReset().mockResolvedValue({ ok: true })
  vi.mocked(clearCartAction).mockReset().mockResolvedValue({ ok: true })
})

describe('CustomerCartView', () => {
  it("shows the API's subtotal, shipping and total (600 + 50 = 650)", () => {
    render(<CustomerCartView cart={view(top)} />)
    const summary = screen.getByRole('region', { name: 'Order summary' })
    expect(within(summary).getByText('Subtotal').nextSibling).toHaveTextContent(/EGP.600\.00/)
    expect(within(summary).getByText('Shipping').nextSibling).toHaveTextContent(/EGP.50\.00/)
    expect(within(summary).getByText('Total').nextSibling).toHaveTextContent(/EGP.650\.00/)
  })

  it('links to checkout when the cart can be checked out (FR-015)', () => {
    render(<CustomerCartView cart={view(top)} />)
    expect(screen.getByRole('link', { name: 'Checkout' })).toHaveAttribute('href', '/checkout')
  })

  it('disables checkout while a line needs attention', () => {
    render(<CustomerCartView cart={view(top, tee)} />)
    expect(screen.queryByRole('link', { name: 'Checkout' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled()
    expect(screen.getByText('Update or remove the items marked above to check out.')).toBeInTheDocument()
  })

  it('changes a quantity by the cart line id', async () => {
    render(<CustomerCartView cart={view(top)} />)
    await userEvent.click(screen.getByRole('button', { name: 'Increase quantity of Basic Ribbed Top' }))
    expect(updateCartItemAction).toHaveBeenCalledWith({ itemId: top.itemId, quantity: 3 })
  })

  it('removes a line by its id', async () => {
    render(<CustomerCartView cart={view(top, tee)} />)
    await userEvent.click(screen.getByRole('button', { name: 'Remove Classic Cotton T-Shirt' }))
    expect(removeCartItemAction).toHaveBeenCalledWith({ itemId: tee.itemId })
  })

  it('clears the cart after the customer confirms', async () => {
    render(<CustomerCartView cart={view(top)} />)
    await userEvent.click(screen.getByRole('button', { name: 'Clear cart' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Clear cart' }))
    expect(clearCartAction).toHaveBeenCalledOnce()
  })

  it('shows the friendly message when a change fails', async () => {
    vi.mocked(updateCartItemAction).mockResolvedValue({ ok: false, message: 'Only 1 available in total.' })
    render(<CustomerCartView cart={view(top)} />)
    await userEvent.click(screen.getByRole('button', { name: 'Increase quantity of Basic Ribbed Top' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 available in total.')
  })

  it('sends nothing for a line without a cart line id', async () => {
    const cart = view(top)
    const withoutId = { ...cart, lines: [{ ...cart.lines[0], itemId: null }] }
    render(<CustomerCartView cart={withoutId} />)
    await userEvent.click(screen.getByRole('button', { name: 'Increase quantity of Basic Ribbed Top' }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove Basic Ribbed Top' }))
    expect(updateCartItemAction).not.toHaveBeenCalled()
    expect(removeCartItemAction).not.toHaveBeenCalled()
  })

  it('does not offer checkout without the API totals', () => {
    render(<CustomerCartView cart={{ ...view(top), shipping: null }} />)
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled()
  })

  it('disables the line being saved', async () => {
    let finish: (value: { ok: true }) => void = () => {}
    vi.mocked(removeCartItemAction).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    render(<CustomerCartView cart={view(top, tee)} />)
    await userEvent.click(screen.getByRole('button', { name: 'Remove Classic Cotton T-Shirt' }))
    expect(screen.getByRole('button', { name: 'Remove Classic Cotton T-Shirt' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remove Basic Ribbed Top' })).toBeEnabled()
    finish({ ok: true })
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Remove Classic Cotton T-Shirt' })).toBeEnabled())
  })
})

describe('CustomerCartView in Arabic', () => {
  it('links to checkout in Arabic', () => {
    renderWithI18n(<CustomerCartView cart={view(top)} />, 'ar')
    expect(screen.getByRole('link', { name: 'كمل الطلب' })).toHaveAttribute('href', '/checkout')
  })

  it('explains in Arabic why checkout is disabled', () => {
    renderWithI18n(<CustomerCartView cart={view(top, tee)} />, 'ar')
    expect(screen.getByRole('button', { name: 'كمل الطلب' })).toBeDisabled()
    expect(screen.getByText('عدل أو احذف المنتجات اللي متعلم عليها فوق عشان تكمل الطلب.')).toBeInTheDocument()
  })
})
