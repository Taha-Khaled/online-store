// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { getCategories, getFilterOptions, getProduct, getProducts } from '@/lib/api/catalog'
import { createCookieJar } from '../../helpers/cookie-jar'
import { apiError } from '../../msw/handlers'
import { server } from '../../msw/server'

vi.mock('next/headers', () => ({ cookies: async () => createCookieJar() }))

const API = 'http://api.test'

describe('catalog API', () => {
  it('loads the category tree', async () => {
    const tree = await getCategories()
    expect(tree.map((c) => c.name)).toEqual(['Men', 'Women', 'Shoes'])
  })

  it('lists products with the default page of 12', async () => {
    const page = await getProducts()
    expect(page).toMatchObject({ totalCount: 18, totalPages: 2, page: 1 })
    expect(page.items).toHaveLength(12)
  })

  it('passes every list parameter to the API and drops featured=false', async () => {
    let url: URL | undefined
    server.use(
      http.get(`${API}/api/products`, ({ request }) => {
        url = new URL(request.url)
        return HttpResponse.json({ items: [], page: 2, pageSize: 12, totalCount: 0, totalPages: 0 })
      }),
    )
    await getProducts({
      search: 'shoes',
      category: 'shoes',
      color: ['Black'],
      size: ['42', '43'],
      minPrice: 100,
      maxPrice: 900,
      featured: false,
      sort: 'priceAsc',
      page: 2,
      pageSize: 12,
    })
    expect(url?.search).toBe(
      '?search=shoes&category=shoes&color=Black&size=42&size=43&minPrice=100&maxPrice=900&sort=priceAsc&page=2&pageSize=12',
    )
  })

  it('sends featured=true when asked', async () => {
    const page = await getProducts({ featured: true })
    expect(page.totalCount).toBe(6)
  })

  it('rejects an unknown category with categoryNotFound', async () => {
    await expect(getProducts({ category: 'nope' })).rejects.toMatchObject({ code: 'categoryNotFound', status: 404 })
    await expect(getFilterOptions('nope')).rejects.toMatchObject({ code: 'categoryNotFound' })
  })

  it('loads a product by slug', async () => {
    const product = await getProduct('classic-cotton-t-shirt')
    expect(product?.colors.map((c) => c.name)).toEqual(['Black', 'White', 'Navy'])
  })

  it('returns null for an unknown or inactive product', async () => {
    await expect(getProduct('does-not-exist')).resolves.toBeNull()
  })

  it('encodes the slug in the path', async () => {
    let path: string | undefined
    server.use(
      http.get(`${API}/api/products/:slug`, ({ request }) => {
        path = new URL(request.url).pathname
        return apiError(404, 'productNotFound', 'Product not found.')
      }),
    )
    await getProduct('a/b c')
    expect(path).toBe('/api/products/a%2Fb%20c')
  })

  it('rethrows other product errors', async () => {
    server.use(http.get(`${API}/api/products/:slug`, () => apiError(500, 'internalError', 'Unexpected error.')))
    await expect(getProduct('classic-cotton-t-shirt')).rejects.toMatchObject({ code: 'internalError' })
  })

  it('loads filter options for all products or one category', async () => {
    await expect(getFilterOptions()).resolves.toMatchObject({ minPrice: 300, maxPrice: 2200 })
    await expect(getFilterOptions('shoes')).resolves.toMatchObject({ minPrice: 400, maxPrice: 2200 })
  })
})
