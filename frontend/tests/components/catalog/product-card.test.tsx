import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProductCard } from '@/components/catalog/product-card'
import { productSummaries } from '../../fixtures/catalog'

const tshirt = productSummaries[0]
const NBSP = ' '

describe('ProductCard', () => {
  it('links the image and name to the product page', () => {
    render(<ProductCard product={tshirt} />)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/products/classic-cotton-t-shirt')
    expect(screen.getByRole('heading', { name: 'Classic Cotton T-Shirt' })).toBeInTheDocument()
  })

  it('shows the price in EGP', () => {
    render(<ProductCard product={tshirt} />)
    expect(screen.getByText(/^EGP.350\.00$/).textContent).toBe(`EGP${NBSP}350.00`)
  })

  it('loads the main image from the images host through next/image, with the product name as alt', () => {
    render(<ProductCard product={tshirt} />)
    const img = screen.getByRole('img', { name: 'Classic Cotton T-Shirt' })
    expect(decodeURIComponent(img.getAttribute('src') ?? '')).toContain(
      'http://api.test/images/products/classic-cotton-t-shirt-black.jpg',
    )
  })

  it('names the available colors for screen readers', () => {
    render(<ProductCard product={tshirt} />)
    expect(screen.getByRole('list', { name: 'Colors: Black, White, Navy' })).toBeInTheDocument()
    expect(screen.getByTitle('White')).toHaveStyle({ backgroundColor: '#FFFFFF' })
  })

  it('uses the local placeholder when there is no main image', () => {
    render(<ProductCard product={{ ...tshirt, mainImageUrl: null }} />)
    expect(screen.getByRole('img')).toHaveAttribute('src', '/placeholder.svg')
  })

  it('marks products that are out of stock and omits an empty color list', () => {
    render(<ProductCard product={{ ...tshirt, inStock: false, colors: [] }} />)
    expect(screen.getByText('Out of stock')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })
})
