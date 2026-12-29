import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AddToCart } from '@/components/product/add-to-cart'
import { addToCartAction } from '@/lib/cart/actions'
import { addToGuestCart, clearGuestCart, readGuestCart } from '@/lib/cart/guest-cart-store'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('@/lib/cart/actions', () => ({ addToCartAction: vi.fn() }))

const SLUG = 'basic-ribbed-top'
const addButton = () => screen.getByRole('button', { name: 'Add to cart' })

beforeEach(() => {
  localStorage.clear()
  clearGuestCart()
})

describe('AddToCart for a visitor', () => {
  it('cannot be used until a color and an in-stock size are chosen (FR-004)', () => {
    render(<AddToCart mode="guest" slug={SLUG} variant={null} quantity={1} />)
    expect(addButton()).toBeDisabled()
    expect(screen.getByText('Choose a size to add this item to your cart.')).toBeInTheDocument()
  })

  it('adds the chosen quantity to the guest cart and confirms (AC 1)', async () => {
    render(<AddToCart mode="guest" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={2} />)
    await userEvent.click(addButton())
    expect(readGuestCart()).toEqual([{ variantId: 902, slug: SLUG, quantity: 2 }])
    expect(screen.getByRole('status')).toHaveTextContent('Added to your cart.')
  })

  it('explains the limit when Black/M (max 1) is added twice (AC 3)', async () => {
    render(<AddToCart mode="guest" slug="classic-cotton-t-shirt" variant={{ id: 102, maxQuantity: 1 }} quantity={1} />)
    await userEvent.click(addButton())
    await userEvent.click(addButton())
    expect(readGuestCart()).toEqual([{ variantId: 102, slug: 'classic-cotton-t-shirt', quantity: 1 }])
    expect(screen.getByRole('status')).toHaveTextContent('You already have the most you can buy of this item (1).')
  })

  it('adds up to the limit and says so', async () => {
    addToGuestCart({ variantId: 902, slug: SLUG, quantity: 4 }, 5)
    render(<AddToCart mode="guest" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={3} />)
    await userEvent.click(addButton())
    expect(readGuestCart()[0].quantity).toBe(5)
    expect(screen.getByRole('status')).toHaveTextContent('Added to your cart. You can have at most 5 of this item.')
  })

  it('speaks Arabic: the button, the size hint and each guest message', async () => {
    const { unmount } = renderWithI18n(<AddToCart mode="guest" slug={SLUG} variant={null} quantity={1} />, 'ar')
    expect(screen.getByRole('button', { name: 'ضيف للسلة' })).toBeDisabled()
    expect(screen.getByText('اختار المقاس عشان تضيف المنتج للسلة.')).toBeInTheDocument()
    unmount()

    renderWithI18n(<AddToCart mode="guest" slug="classic-cotton-t-shirt" variant={{ id: 102, maxQuantity: 1 }} quantity={1} />, 'ar')
    const add = screen.getByRole('button', { name: 'ضيف للسلة' })
    await userEvent.click(add)
    expect(screen.getByRole('status')).toHaveTextContent('اتضاف للسلة.')
    await userEvent.click(add)
    expect(screen.getByRole('status')).toHaveTextContent('إنت واخد أقصى كمية من المنتج ده خلاص (1).')
  })

  it('caps and refuses in Arabic', async () => {
    addToGuestCart({ variantId: 902, slug: SLUG, quantity: 4 }, 5)
    const { unmount } = renderWithI18n(<AddToCart mode="guest" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={3} />, 'ar')
    await userEvent.click(screen.getByRole('button', { name: 'ضيف للسلة' }))
    expect(screen.getByRole('status')).toHaveTextContent('اتضاف للسلة. أقصى كمية من المنتج ده 5.')
    unmount()

    for (let id = 1; id <= 30; id++) addToGuestCart({ variantId: id, slug: SLUG, quantity: 1 }, 5)
    renderWithI18n(<AddToCart mode="guest" slug={SLUG} variant={{ id: 777, maxQuantity: 5 }} quantity={1} />, 'ar')
    await userEvent.click(screen.getByRole('button', { name: 'ضيف للسلة' }))
    expect(screen.getByRole('status')).toHaveTextContent('سلتك اتملت (30 منتج مختلف).')
  })

  it('refuses a 31st different item', async () => {
    for (let id = 1; id <= 30; id++) addToGuestCart({ variantId: id, slug: SLUG, quantity: 1 }, 5)
    render(<AddToCart mode="guest" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={1} />)
    await userEvent.click(addButton())
    expect(readGuestCart()).toHaveLength(30)
    expect(screen.getByRole('status')).toHaveTextContent('Your cart is full (30 different items).')
  })
})

describe('AddToCart for a customer', () => {
  beforeEach(() => {
    vi.mocked(addToCartAction).mockReset()
  })

  it('adds to the server cart with the product page as the return path, never the guest cart', async () => {
    vi.mocked(addToCartAction).mockResolvedValue({ ok: true })
    render(<AddToCart mode="customer" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={2} />)
    await userEvent.click(addButton())
    expect(addToCartAction).toHaveBeenCalledWith({ variantId: 902, quantity: 2, returnPath: '/products/basic-ribbed-top' })
    expect(await screen.findByText('Added to your cart.')).toBeInTheDocument()
    expect(readGuestCart()).toEqual([])
  })

  it("shows the API's friendly message next to the button (FR-006)", async () => {
    vi.mocked(addToCartAction).mockResolvedValue({ ok: false, message: 'Only 1 available in total.' })
    render(<AddToCart mode="customer" slug={SLUG} variant={{ id: 102, maxQuantity: 1 }} quantity={1} />)
    await userEvent.click(addButton())
    expect(await screen.findByRole('status')).toHaveTextContent('Only 1 available in total.')
  })

  it('disables the button while the item is being added', async () => {
    let finish: (value: { ok: true }) => void = () => {}
    vi.mocked(addToCartAction).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    render(<AddToCart mode="customer" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={1} />)
    await userEvent.click(addButton())
    expect(addButton()).toBeDisabled()
    finish({ ok: true })
    expect(await screen.findByText('Added to your cart.')).toBeInTheDocument()
    // The message and the end of the pending state may land in separate renders.
    await vi.waitFor(() => expect(addButton()).toBeEnabled())
  })
})

describe('AddToCart without a cart', () => {
  it('renders nothing (admins, FR-003)', () => {
    const { container } = render(<AddToCart mode="none" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={1} />)
    expect(container).toBeEmptyDOMElement()
  })
})
