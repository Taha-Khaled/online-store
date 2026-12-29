import { render, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProductsPage, { generateMetadata } from '@/app/(store)/products/page'
import { createCookieJar } from '../helpers/cookie-jar'
import { renderWithI18n } from '../helpers/i18n'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

let jar = createCookieJar()
vi.mock('next/headers', () => ({ cookies: async () => jar }))

beforeEach(() => {
  jar = createCookieJar()
})

describe('products page in Arabic', () => {
  beforeEach(() => jar.set('locale', 'ar'))

  it('shows the heading, the Arabic plural count and the pagination in Arabic', async () => {
    renderWithI18n(await ProductsPage({ searchParams: Promise.resolve({}) }), 'ar')
    expect(screen.getByRole('heading', { level: 1, name: 'المنتجات' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('18 منتج')
    expect(screen.getByText('صفحة 1 من 2')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'رتب حسب' })).toBeInTheDocument()
  })

  it('keeps the search term as typed inside the Arabic heading', async () => {
    renderWithI18n(await ProductsPage({ searchParams: Promise.resolve({ search: 'tee' }) }), 'ar')
    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('نتايج البحث عن «tee»')
    expect(within(heading).getByText('tee').tagName).toBe('BDI')
  })

  it('titles the page in Arabic', async () => {
    expect(await generateMetadata()).toEqual({ title: 'المنتجات', description: 'اتفرج على اللبس والجزم حسب القسم واللون والمقاس والسعر.' })
  })
})

describe('products page metadata', () => {
  it('titles the page in English by default', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Products',
      description: 'Browse clothes and shoes by category, color, size and price.',
    })
  })
})
vi.mock('next/navigation', async (importActual) => ({
  ...(await importActual<typeof import('next/navigation')>()),
  useRouter: () => ({ push: vi.fn() }),
}))

const API = 'http://api.test'

async function renderProducts(params: Record<string, string | string[]> = {}) {
  render(await ProductsPage({ searchParams: Promise.resolve(params) }))
}

function captureListQuery() {
  const seen: URLSearchParams[] = []
  server.use(
    http.get(`${API}/api/products`, ({ request }) => {
      seen.push(new URL(request.url).searchParams)
      return HttpResponse.json({ items: [], page: 1, pageSize: 12, totalCount: 0, totalPages: 0 })
    }),
  )
  return seen
}

describe('products page', () => {
  it('shows 18 products, 12 on the first page, with pagination (AC2)', async () => {
    await renderProducts()
    expect(screen.getByRole('heading', { level: 1, name: 'Products' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('18 products')
    expect(screen.getAllByRole('article')).toHaveLength(12)
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
  })

  it('shows the remaining 6 on page 2', async () => {
    await renderProducts({ page: '2' })
    expect(screen.getAllByRole('article')).toHaveLength(6)
    expect(screen.getByRole('link', { name: 'Previous page' })).toHaveAttribute('href', '/products')
  })

  it('sends the URL query to the API with the fixed page size, dropping invalid values', async () => {
    const seen = captureListQuery()
    await renderProducts({ search: 'shoes', size: '42', sort: 'bogus', page: '0', color: ['Black', 'White'] })
    expect(seen[0].toString()).toBe('search=shoes&color=Black&color=White&size=42&sort=newest&page=1&pageSize=12')
  })

  it('shows the category products for Shoes (AC4: 6 products)', async () => {
    await renderProducts({ category: 'shoes' })
    expect(screen.getByRole('status')).toHaveTextContent('6 products')
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })

  it('loads the filter options of the current category for the filter panel', async () => {
    const seen: (string | null)[] = []
    server.use(
      http.get(`${API}/api/products/filters`, ({ request }) => {
        seen.push(new URL(request.url).searchParams.get('category'))
        return HttpResponse.json({ colors: [{ name: 'Brown', hexCode: '#6B4423' }], sizes: [{ name: '44' }], minPrice: 700, maxPrice: 1800 })
      }),
    )
    await renderProducts({ category: 'shoes-sandals' })
    expect(seen).toEqual(['shoes-sandals'])
    const sidebar = screen.getByRole('complementary', { name: 'Filters' })
    expect(within(sidebar).getByRole('checkbox', { name: 'Brown' })).toBeInTheDocument()
    expect(within(sidebar).getByRole('checkbox', { name: '44' })).toBeInTheDocument()
  })

  it('shows the 404 page when the filter endpoint does not know the category', async () => {
    server.use(http.get(`${API}/api/products/filters`, () => apiError(404, 'categoryNotFound', 'Category not found.')))
    await expect(renderProducts()).rejects.toMatchObject({ digest: expect.stringContaining('404') })
  })

  it('titles a search and keeps the current sort in the sort control', async () => {
    await renderProducts({ search: 'tee', sort: 'priceAsc' })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Results for “tee”')
    expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveValue('priceAsc')
  })

  it('uses the singular for one product', async () => {
    await renderProducts({ search: 'oxford' })
    expect(screen.getByRole('status')).toHaveTextContent(/^1 product$/)
  })

  it('shows a clear empty message when nothing matches', async () => {
    await renderProducts({ search: 'nothing-matches-this' })
    expect(screen.getByRole('heading', { name: 'No products found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Clear filters' })).toHaveAttribute('href', '/products')
  })

  it('offers page 1 when the page is past the end', async () => {
    await renderProducts({ category: 'men', page: '9' })
    expect(screen.getByText('This page is past the end of the results.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to page 1' })).toHaveAttribute('href', '/products?category=men')
  })

  it('shows the 404 page for an unknown category', async () => {
    await expect(renderProducts({ category: 'no-such-category' })).rejects.toMatchObject({
      digest: expect.stringContaining('404'),
    })
  })

  it('lets other API errors reach the error page', async () => {
    server.use(http.get(`${API}/api/products`, () => apiError(500, 'internalError', 'Unexpected error.')))
    await expect(renderProducts()).rejects.toMatchObject({ code: 'internalError' })
  })

  it('renders each card as a link to its product', async () => {
    await renderProducts({ search: 'classic cotton' })
    const card = screen.getByRole('article')
    expect(within(card).getByRole('link')).toHaveAttribute('href', '/products/classic-cotton-t-shirt')
  })
})
