import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SiteFooter } from '@/components/layout/site-footer'
import { categories } from '../../fixtures/catalog'
import { renderWithI18n } from '../../helpers/i18n'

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

  it('speaks Arabic, keeping category names as entered', () => {
    renderWithI18n(<SiteFooter categories={categories} />, 'ar')
    expect(screen.getByText(/بالجنيه المصري/)).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'روابط آخر الصفحة' })
    expect(within(nav).getByRole('link', { name: 'كل المنتجات' })).toHaveAttribute('href', '/products')
    expect(within(nav).getByRole('link', { name: 'Men' })).toBeInTheDocument()
  })
})
