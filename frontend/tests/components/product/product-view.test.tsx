import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { ProductView } from '@/components/product/product-view'
import { clearGuestCart, readGuestCart } from '@/lib/cart/guest-cart-store'
import { classicTShirt, productDetails } from '../../fixtures/catalog'
import { renderWithI18n } from '../../helpers/i18n'

function mainImageSrc() {
  return decodeURIComponent(screen.getByRole('img', { name: /Classic Cotton T-Shirt – / }).getAttribute('src') ?? '')
}

const colorGroup = () => screen.getByRole('group', { name: /^Color/ })
const sizeGroup = () => screen.getByRole('group', { name: 'Size' })
const quantity = () => screen.getByRole('status', { name: 'Quantity' })
const increase = () => screen.getByRole('button', { name: 'Increase quantity' })
const decrease = () => screen.getByRole('button', { name: 'Decrease quantity' })

describe('ProductView in Arabic', () => {
  it('labels the pickers in Arabic, keeping color and size names as entered', async () => {
    renderWithI18n(<ProductView product={classicTShirt} />, 'ar')
    const colors = screen.getByRole('group', { name: 'اللون: Black' })
    expect(within(colors).getByText('Black', { selector: 'bdi:not(.font-normal)' })).toBeInTheDocument()
    const sizes = screen.getByRole('group', { name: 'المقاس' })
    expect(screen.getByText('اختار المقاس الأول عشان تغير الكمية.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'زود الكمية' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'قلل الكمية' })).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'الكمية' })).toHaveTextContent('1')

    await userEvent.click(within(colors).getByRole('radio', { name: 'White' }))
    expect(within(sizes).getByRole('radio', { name: /^L\s*\(خلصان\)$/ })).toBeDisabled()
    await userEvent.click(within(colors).getByRole('radio', { name: 'Black' }))
    await userEvent.click(within(sizes).getByRole('radio', { name: 'M' }))
    expect(screen.getByText('فاضل قطعة واحدة بس من المقاس ده.')).toBeInTheDocument()
  })
})

describe('ProductView with classic-cotton-t-shirt (AC5)', () => {
  it('offers 3 colors and starts on Black with its image', () => {
    render(<ProductView product={classicTShirt} />)
    expect(within(colorGroup()).getAllByRole('radio')).toHaveLength(3)
    expect(within(colorGroup()).getByRole('radio', { name: 'Black' })).toBeChecked()
    expect(colorGroup()).toHaveAccessibleName('Color: Black')
    expect(mainImageSrc()).toContain('classic-cotton-t-shirt-black.jpg')
  })

  it('switches the images and disables L when White is chosen', async () => {
    render(<ProductView product={classicTShirt} />)
    await userEvent.click(within(colorGroup()).getByRole('radio', { name: 'White' }))
    expect(screen.getByRole('img', { name: 'Classic Cotton T-Shirt – White' })).toBeInTheDocument()
    expect(mainImageSrc()).toContain('classic-cotton-t-shirt-white.jpg')
    expect(within(sizeGroup()).getByRole('radio', { name: /^L\s*\(out of stock\)$/ })).toBeDisabled()
    expect(within(sizeGroup()).getByRole('radio', { name: 'M' })).toBeEnabled()
  })

  it('does not let Black/M go above 1', async () => {
    render(<ProductView product={classicTShirt} />)
    await userEvent.click(within(sizeGroup()).getByRole('radio', { name: 'M' }))
    expect(quantity()).toHaveTextContent('1')
    expect(increase()).toBeDisabled()
    expect(screen.getByText('Only 1 left in this size.')).toBeInTheDocument()
  })

  it('counts up to 5 and back down for a well-stocked size', async () => {
    render(<ProductView product={classicTShirt} />)
    await userEvent.click(within(sizeGroup()).getByRole('radio', { name: 'S' }))
    expect(decrease()).toBeDisabled()
    for (let i = 0; i < 4; i++) await userEvent.click(increase())
    expect(quantity()).toHaveTextContent('5')
    expect(increase()).toBeDisabled()
    await userEvent.click(decrease())
    expect(quantity()).toHaveTextContent('4')
  })

  it('keeps the quantity at 1 until a size is chosen, and says so', () => {
    render(<ProductView product={classicTShirt} />)
    expect(quantity()).toHaveTextContent('1')
    expect(increase()).toBeDisabled()
    expect(screen.getByText('Choose a size to change the quantity.')).toBeInTheDocument()
  })

  it('clears a size that is out of stock in the new color and lowers the quantity', async () => {
    render(<ProductView product={classicTShirt} />)
    await userEvent.click(within(sizeGroup()).getByRole('radio', { name: 'L' }))
    await userEvent.click(increase())
    expect(quantity()).toHaveTextContent('2')
    await userEvent.click(within(colorGroup()).getByRole('radio', { name: 'White' }))
    expect(within(sizeGroup()).getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)).toHaveLength(0)
    expect(quantity()).toHaveTextContent('1')
  })

  it('renders the server details and no add-to-cart without a cart mode', () => {
    render(
      <ProductView product={classicTShirt}>
        <h1>Classic Cotton T-Shirt</h1>
      </ProductView>,
    )
    expect(screen.getByRole('heading', { name: 'Classic Cotton T-Shirt' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add to cart' })).not.toBeInTheDocument()
  })
})

describe('ProductView add to cart (006)', () => {
  const addButton = () => screen.getByRole('button', { name: 'Add to cart' })

  beforeEach(() => {
    localStorage.clear()
    clearGuestCart()
  })

  it('enables "Add to cart" only after an in-stock size is chosen', async () => {
    render(<ProductView product={classicTShirt} cartMode="guest" />)
    expect(addButton()).toBeDisabled()
    await userEvent.click(within(sizeGroup()).getByRole('radio', { name: 'S' }))
    expect(addButton()).toBeEnabled()
  })

  it('adds the chosen variant and quantity to the guest cart', async () => {
    render(<ProductView product={classicTShirt} cartMode="guest" />)
    await userEvent.click(within(sizeGroup()).getByRole('radio', { name: 'S' }))
    await userEvent.click(increase())
    await userEvent.click(addButton())
    expect(readGuestCart()).toEqual([{ variantId: 101, slug: 'classic-cotton-t-shirt', quantity: 2 }])
  })

  it('starts without the previous message after the size changes', async () => {
    render(<ProductView product={classicTShirt} cartMode="guest" />)
    await userEvent.click(within(sizeGroup()).getByRole('radio', { name: 'S' }))
    await userEvent.click(addButton())
    expect(screen.getByText('Added to your cart.')).toBeInTheDocument()
    await userEvent.click(within(sizeGroup()).getByRole('radio', { name: 'L' }))
    expect(screen.queryByText('Added to your cart.')).not.toBeInTheDocument()
  })
})

describe('ProductView edge cases', () => {
  it('says when every size of the color is out of stock', () => {
    const sneakers = productDetails('everyday-white-sneakers')!
    const soldOut = { ...sneakers, variants: sneakers.variants.map((v) => ({ ...v, inStock: false, maxQuantity: 0 })) }
    render(<ProductView product={soldOut} />)
    expect(within(sizeGroup()).getAllByRole('radio').every((radio) => (radio as HTMLInputElement).disabled)).toBe(true)
    expect(screen.getByText('This color is out of stock.')).toBeInTheDocument()
    expect(screen.queryByText('Choose a size to change the quantity.')).not.toBeInTheDocument()
  })

  it('shows the placeholder and no color choice for a product without colors', () => {
    render(<ProductView product={{ ...classicTShirt, colors: [], variants: [] }} />)
    expect(screen.queryByRole('group', { name: /^Color/ })).not.toBeInTheDocument()
    expect(screen.getByRole('img')).toHaveAttribute('src', '/placeholder.svg')
  })
})
