import { render, screen, within } from '@testing-library/react'
import { http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AdminProductsPage, { generateMetadata } from '@/app/admin/products/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminProduct, adminVariant } from '../fixtures/admin'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { redirectTarget } from '../helpers/redirect'
import { setAdminProducts } from '../msw/admin'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const API = 'http://api.test'
const page = (query: Record<string, string> = {}) => AdminProductsPage({ searchParams: Promise.resolve(query) })

function captureProductsQuery() {
  const seen: { params?: URLSearchParams } = {}
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (url.pathname === '/api/admin/products') seen.params = url.searchParams
  })
  return seen
}

const rowNames = () =>
  within(screen.getByRole('table', { name: 'Products' }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('link')[0].textContent)

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
  setAdminProducts([
    adminProduct(),
    adminProduct({
      id: 2,
      name: 'Slim Fit Chinos',
      slug: 'slim-fit-chinos',
      price: 600,
      category: { id: 5, name: 'Shirts', parentName: 'Men' },
      isActive: false,
      isFeatured: false,
      variants: [adminVariant({ id: 31, sku: 'MCH-001-NVY-L', stock: 8 })],
      images: [],
    }),
  ])
})

afterEach(() => {
  server.events.removeAllListeners()
})

describe('admin products page (US2, FR-011)', () => {
  it('lists active and inactive products with the API defaults (AC 3)', async () => {
    const seen = captureProductsQuery()
    render(await page())
    expect((await generateMetadata()).title).toBe('Products')
    expect(screen.getByRole('heading', { level: 1, name: 'Products' })).toBeInTheDocument()
    expect(Object.fromEntries(seen.params!)).toEqual({ sort: 'newest', page: '1', pageSize: '20' })
    expect(rowNames()).toEqual(['Slim Fit Chinos', 'Classic Cotton T-Shirt'])
    expect(screen.getByRole('status')).toHaveTextContent('2 products')
    expect(screen.getByRole('link', { name: 'New product' })).toHaveAttribute('href', '/admin/products/new')
  })

  it('sends the filters from the address and keeps the valid ones when one is wrong', async () => {
    const seen = captureProductsQuery()
    render(await page({ search: 'MTS-001-BLK-M', categoryId: 'shirts', lowStock: 'true', sort: 'nameAsc' }))
    expect(Object.fromEntries(seen.params!)).toEqual({ search: 'MTS-001-BLK-M', lowStock: 'true', sort: 'nameAsc', page: '1', pageSize: '20' })
    expect(rowNames()).toEqual(['Classic Cotton T-Shirt'])
    expect(screen.getByRole('status')).toHaveTextContent('1 product')
    expect(screen.getByLabelText('Search')).toHaveValue('MTS-001-BLK-M')
    expect(screen.getByLabelText('Stock')).toHaveValue('true')
  })

  it('shows the category filter with child categories grouped by parent', async () => {
    render(await page({ categoryId: '4' }))
    const select = screen.getByLabelText('Category')
    expect(select).toHaveValue('4')
    expect(within(select).getByRole('group', { name: 'Men' })).toHaveTextContent('ShirtsT-Shirts')
  })

  it('says when nothing matches', async () => {
    render(await page({ search: 'nothing-like-this' }))
    expect(screen.getByText('No products match these filters.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('pages with links that keep the filters', async () => {
    setAdminProducts(Array.from({ length: 21 }, (_, i) => adminProduct({ id: i + 1, name: `Product ${i + 1}` })))
    render(await page({ active: 'true', page: '2' }))
    expect(rowNames()).toEqual(['Product 1'])
    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute('href', '/admin/products?active=true')
  })

  it('ends a session the API no longer accepts and comes back to the same list', async () => {
    server.use(http.get(`${API}/api/admin/products`, () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(page({ lowStock: 'true' }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fproducts%3FlowStock%3Dtrue',
    )
  })

  it('lets other API errors reach the error page', async () => {
    server.use(http.get(`${API}/api/admin/lookups`, () => apiError(500, 'internalError', 'Unexpected error.')))
    await expect(page()).rejects.toMatchObject({ code: 'internalError' })
  })
})

describe('admin products page in Arabic', () => {
  it('shows the title, count and empty message in Arabic', async () => {
    jar.set('locale', 'ar')
    expect((await generateMetadata()).title).toBe('المنتجات')
    renderWithI18n(await page(), 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'المنتجات' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'منتج جديد' })).toHaveAttribute('href', '/admin/products/new')
    expect(screen.getByRole('status')).toHaveTextContent(/منتج/)
    setAdminProducts([])
    renderWithI18n(await page(), 'ar')
    expect(screen.getByText('مفيش منتجات بالفلاتر دي.')).toBeInTheDocument()
  })
})
