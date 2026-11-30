import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ProductView } from '@/components/product/product-view'
import { classicTShirt, productDetails } from '../../fixtures/catalog'

function mainImageSrc() {
  return decodeURIComponent(screen.getByRole('img', { name: /Classic Cotton T-Shirt – / }).getAttribute('src') ?? '')
}

const colorGroup = () => screen.getByRole('group', { name: /^Color/ })
const sizeGroup = () => screen.getByRole('group', { name: 'Size' })
const quantity = () => screen.getByRole('status', { name: 'Quantity' })
const increase = () => screen.getByRole('button', { name: 'Increase quantity' })
const decrease = () => screen.getByRole('button', { name: 'Decrease quantity' })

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

  it('reserves the add-to-cart area and renders the server details', () => {
    const { container } = render(
      <ProductView product={classicTShirt}>
        <h1>Classic Cotton T-Shirt</h1>
      </ProductView>,
    )
    expect(container.querySelector('[data-slot="add-to-cart"]')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Classic Cotton T-Shirt' })).toBeInTheDocument()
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
