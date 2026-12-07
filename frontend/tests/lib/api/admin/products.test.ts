// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createProduct, getAdminProduct, getAdminProducts, setProductStatus, updateProduct } from '@/lib/api/admin/products'
import { isApiError } from '@/lib/api/errors'
import { adminProduct } from '../../../fixtures/admin'
import { createCookieJar, type CookieJar } from '../../../helpers/cookie-jar'
import { server } from '../../../msw/server'
import { adminProducts, setAdminProducts } from '../../../msw/admin'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const API = 'http://api.test'
const newProduct = { name: 'Test Hoodie', slug: null, description: 'Warm', price: 500, categoryId: 4, isFeatured: false }

async function apiCode(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    if (isApiError(error)) return error.code
    throw error
  }
  throw new Error('expected the call to fail')
}

beforeEach(() => {
  jar = createCookieJar({ store_at: 'admin-token' })
})

describe('admin products API', () => {
  it('sends every list parameter with a page size of 20 and the Bearer token', async () => {
    let url: URL | undefined
    let authorization: string | null = null
    server.use(
      http.get(`${API}/api/admin/products`, ({ request }) => {
        url = new URL(request.url)
        authorization = request.headers.get('authorization')
        return HttpResponse.json({ items: [], page: 2, pageSize: 20, totalCount: 0, totalPages: 0 })
      }),
    )
    await getAdminProducts({ search: 'MTS', categoryId: 4, active: false, featured: true, lowStock: true, sort: 'priceAsc', page: 2 })
    expect(Object.fromEntries(url!.searchParams)).toEqual({
      search: 'MTS',
      categoryId: '4',
      active: 'false',
      featured: 'true',
      lowStock: 'true',
      sort: 'priceAsc',
      page: '2',
      pageSize: '20',
    })
    expect(authorization).toBe('Bearer admin-token')
  })

  it('finds a product by SKU and filters low stock (fake follows the API)', async () => {
    setAdminProducts([adminProduct(), adminProduct({ id: 2, name: 'Plain Tee', slug: 'plain-tee', variants: [] })])
    await expect(getAdminProducts({ search: 'mts-001-blk-m' })).resolves.toMatchObject({ totalCount: 1, items: [{ id: 1, hasLowStock: true }] })
    await expect(getAdminProducts({ lowStock: true })).resolves.toMatchObject({ totalCount: 1 })
  })

  it('reads one product, or null for an unknown one', async () => {
    await expect(getAdminProduct(1)).resolves.toMatchObject({ id: 1, slug: 'classic-cotton-t-shirt' })
    await expect(getAdminProduct(999)).resolves.toBeNull()
  })

  it('rethrows other errors when reading a product', async () => {
    server.use(http.get(`${API}/api/admin/products/:id`, () => HttpResponse.json({}, { status: 500 })))
    await expect(apiCode(getAdminProduct(1))).resolves.toBe('unexpected')
  })

  it('creates an inactive product with a generated slug', async () => {
    await expect(createProduct(newProduct)).resolves.toMatchObject({ slug: 'test-hoodie', isActive: false })
    expect(adminProducts()).toHaveLength(2)
  })

  it('updates a product, keeping its slug when none is sent', async () => {
    await expect(updateProduct(1, { ...newProduct, name: 'Renamed Tee' })).resolves.toMatchObject({
      name: 'Renamed Tee',
      slug: 'classic-cotton-t-shirt',
    })
  })

  it('reports what is missing when activating a product that is not ready', async () => {
    const created = await createProduct(newProduct)
    try {
      await setProductStatus(created.id, true)
      expect.unreachable()
    } catch (error) {
      expect(isApiError(error) && error.code).toBe('productNotReady')
      expect(isApiError(error) && error.details).toEqual({ hasVariants: false, hasImages: false })
    }
    await expect(setProductStatus(1, false)).resolves.toMatchObject({ isActive: false })
  })
})
