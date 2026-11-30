import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SiteHeader } from '@/components/layout/site-header'

describe('SiteHeader', () => {
  it('links the logo to the home page', () => {
    render(<SiteHeader />)
    expect(screen.getByRole('link', { name: 'Store' })).toHaveAttribute('href', '/')
  })

  it('has a search form that sends `search` to /products with GET', () => {
    render(<SiteHeader />)
    const form = screen.getByRole('search')
    expect(form).toHaveAttribute('action', '/products')
    expect(form).toHaveAttribute('method', 'get')
    const input = within(form).getByRole('searchbox', { name: 'Search products' })
    expect(input).toHaveAttribute('name', 'search')
    expect(input).toHaveAttribute('maxlength', '100')
    expect(within(form).getByRole('button', { name: 'Search' })).toHaveAttribute('type', 'submit')
  })

  it('reserves the cart area for 006', () => {
    const { container } = render(<SiteHeader />)
    expect(container.querySelector('[data-slot="cart"]')).toBeInTheDocument()
  })

  it('renders the category and account menu slots', () => {
    render(<SiteHeader categoryMenu={<nav aria-label="Categories" />} accountMenu={<span>Demo Customer</span>} />)
    expect(screen.getByRole('navigation', { name: 'Categories' })).toBeInTheDocument()
    expect(screen.getByText('Demo Customer')).toBeInTheDocument()
  })
})
