import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProductGrid } from '@/components/catalog/product-grid'
import { productSummaries } from '../../fixtures/catalog'

const six = productSummaries.slice(0, 6)

describe('ProductGrid', () => {
  it('renders one card per product in order', () => {
    render(<ProductGrid products={six} />)
    const names = screen.getAllByRole('heading').map((heading) => heading.textContent)
    expect(names).toEqual(six.map((p) => p.name))
  })

  it('preloads the first row of images only', () => {
    render(<ProductGrid products={six} />)
    // next/image `preload`: no lazy loading, plus a <link rel="preload"> in the head.
    const loading = screen.getAllByRole('img').map((img) => img.getAttribute('loading'))
    expect(loading).toEqual([null, null, null, null, 'lazy', 'lazy'])
    expect(document.head.querySelectorAll('link[rel="preload"][as="image"]')).toHaveLength(4)
  })
})
