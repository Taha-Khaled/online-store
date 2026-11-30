import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { AddToCart } from '@/components/product/add-to-cart'
import { addToGuestCart, clearGuestCart, readGuestCart } from '@/lib/cart/guest-cart-store'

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

  it('refuses a 31st different item', async () => {
    for (let id = 1; id <= 30; id++) addToGuestCart({ variantId: id, slug: SLUG, quantity: 1 }, 5)
    render(<AddToCart mode="guest" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={1} />)
    await userEvent.click(addButton())
    expect(readGuestCart()).toHaveLength(30)
    expect(screen.getByRole('status')).toHaveTextContent('Your cart is full (30 different items).')
  })
})

describe('AddToCart without a cart', () => {
  it('renders nothing (admins, FR-003)', () => {
    const { container } = render(<AddToCart mode="none" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={1} />)
    expect(container).toBeEmptyDOMElement()
  })
})
