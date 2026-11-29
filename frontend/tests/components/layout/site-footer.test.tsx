import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SiteFooter } from '@/components/layout/site-footer'

describe('SiteFooter', () => {
  it('states EGP prices and links to all products', () => {
    render(<SiteFooter />)
    expect(screen.getByText(/All prices in EGP/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All products' })).toHaveAttribute('href', '/products')
  })

  it('renders extra category links in the footer navigation', () => {
    render(
      <SiteFooter
        categoryLinks={
          <li>
            <a href="/products?category=men">Men</a>
          </li>
        }
      />,
    )
    expect(screen.getByRole('navigation', { name: 'Footer' })).toContainElement(screen.getByRole('link', { name: 'Men' }))
  })
})
