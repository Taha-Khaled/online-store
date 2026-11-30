import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SiteFooter } from '@/components/layout/site-footer'
import { categories } from '../../fixtures/catalog'

describe('SiteFooter', () => {
  it('states EGP prices and links to all products', () => {
    render(<SiteFooter />)
    expect(screen.getByText(/All prices in EGP/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All products' })).toHaveAttribute('href', '/products')
  })

  it('links to each top-level category', () => {
    render(<SiteFooter categories={categories} />)
    const nav = screen.getByRole('navigation', { name: 'Footer' })
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'All products',
      'Men',
      'Women',
      'Shoes',
    ])
    expect(within(nav).getByRole('link', { name: 'Men' })).toHaveAttribute('href', '/products?category=men')
  })
})
