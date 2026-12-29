import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SiteHeader } from '@/components/layout/site-header'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh: vi.fn() }),
}))

describe('SiteHeader', () => {
  it('offers the other language on every page', () => {
    render(<SiteHeader />)
    expect(screen.getByRole('button', { name: 'العربية' })).toBeInTheDocument()
  })

  it('offers English on an Arabic page, with an Arabic search', () => {
    renderWithI18n(<SiteHeader />, 'ar')
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument()
    const form = screen.getByRole('search')
    expect(within(form).getByRole('searchbox', { name: 'بحث في المنتجات' })).toHaveAttribute('placeholder', 'بحث عن منتج')
    expect(within(form).getByRole('button', { name: 'بحث' })).toBeInTheDocument()
  })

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

  it('shows no cart unless one is given (admins)', () => {
    render(<SiteHeader />)
    expect(screen.queryByRole('link', { name: /^Cart/ })).not.toBeInTheDocument()
  })

  it('shows the cart it is given', () => {
    render(<SiteHeader cart={{ mode: 'customer', count: 3 }} />)
    expect(screen.getByRole('link', { name: 'Cart, 3 items' })).toHaveAttribute('href', '/cart')
  })

  it('renders the category and account menu slots', () => {
    render(<SiteHeader categoryMenu={<nav aria-label="Categories" />} accountMenu={<span>Demo Customer</span>} />)
    expect(screen.getByRole('navigation', { name: 'Categories' })).toBeInTheDocument()
    expect(screen.getByText('Demo Customer')).toBeInTheDocument()
  })
})
