import { render, screen, within } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import HomePage from '@/app/(store)/page'
import { createCookieJar } from '../helpers/cookie-jar'
import { formatMoney } from '@/lib/format/money'
import { renderWithI18n } from '../helpers/i18n'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

let jar = createCookieJar()
vi.mock('next/headers', () => ({ cookies: async () => jar }))

beforeEach(() => {
  jar = createCookieJar()
})

async function renderHome() {
  render(await HomePage())
}

describe('home page', () => {
  it('speaks Arabic to an Arabic visitor, keeping product and category names as entered', async () => {
    jar.set('locale', 'ar')
    renderWithI18n(await HomePage(), 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'لبس وجزم لكل يوم' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'اتفرج على كل المنتجات' })).toHaveAttribute('href', '/products')
    const categories = screen.getByRole('region', { name: 'تسوق حسب القسم' })
    expect(within(categories).getByRole('link', { name: 'Men' })).toBeInTheDocument()
    const featured = screen.getByRole('region', { name: 'منتجات مميزة' })
    expect(within(featured).getByRole('heading', { name: 'Classic Cotton T-Shirt' })).toBeInTheDocument()
    expect(within(featured).getAllByText(formatMoney(350, 'ar'), { normalizer: (text) => text }).length).toBeGreaterThan(0)
  })

  it('shows the 6 featured products with images and EGP prices (AC1)', async () => {
    await renderHome()
    const featured = screen.getByRole('region', { name: 'Featured products' })
    expect(within(featured).getAllByRole('article')).toHaveLength(6)
    expect(within(featured).getAllByRole('img')).toHaveLength(6)
    expect(within(featured).getAllByText(/^EGP.\d/)).toHaveLength(6)
    expect(within(featured).getByRole('heading', { name: 'Classic Cotton T-Shirt' })).toBeInTheDocument()
  })

  it('links to the three top-level categories', async () => {
    await renderHome()
    const categories = screen.getByRole('region', { name: 'Shop by category' })
    const links = within(categories).getAllByRole('link')
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Men', '/products?category=men'],
      ['Women', '/products?category=women'],
      ['Shoes', '/products?category=shoes'],
    ])
  })

  it('links to all products', async () => {
    await renderHome()
    expect(screen.getByRole('link', { name: 'Shop all products' })).toHaveAttribute('href', '/products')
  })

  it('still shows the featured products when the categories cannot be loaded', async () => {
    server.use(http.get('http://api.test/api/categories', () => apiError(500, 'internalError', 'Unexpected error.')))
    await renderHome()
    expect(screen.queryByRole('region', { name: 'Shop by category' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(6)
  })
})
