import { render, screen, within } from '@testing-library/react'
import { http } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import HomePage from '@/app/(store)/page'
import { createCookieJar } from '../helpers/cookie-jar'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

vi.mock('next/headers', () => ({ cookies: async () => createCookieJar() }))

async function renderHome() {
  render(await HomePage())
}

describe('home page', () => {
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
