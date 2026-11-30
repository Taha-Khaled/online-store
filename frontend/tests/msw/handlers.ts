import { http, HttpResponse } from 'msw'
import { TEST_API_BASE_URL } from '../helpers/env'
import { authResponse, customerUser } from '../fixtures/auth'
import {
  categories,
  categoryExists,
  filterOptions,
  productCategorySlugs,
  productDetails,
  productSummaries,
} from '../fixtures/catalog'

const api = (path: string) => `${TEST_API_BASE_URL}${path}`

const callCounts = new Map<string, number>()

/** Number of requests the default handler for `route` (e.g. 'POST /api/auth/refresh') received. */
export function callCount(route: string) {
  return callCounts.get(route) ?? 0
}

export function resetCallCounts() {
  callCounts.clear()
}

function count(route: string) {
  callCounts.set(route, callCount(route) + 1)
}

export const apiError = (status: number, code: string, message: string, errors?: Record<string, string[]>) =>
  HttpResponse.json({ code, message, ...(errors ? { errors } : {}) }, { status })

function listProducts(url: URL) {
  const search = url.searchParams.get('search')?.trim().toLowerCase()
  const category = url.searchParams.get('category')
  const featured = url.searchParams.get('featured') === 'true'
  const page = Number(url.searchParams.get('page') ?? 1)
  const pageSize = Number(url.searchParams.get('pageSize') ?? 12)

  if (category && !categoryExists(category)) {
    return apiError(404, 'categoryNotFound', 'Category not found.')
  }

  const items = productSummaries.filter(
    (p) =>
      (!search || p.name.toLowerCase().includes(search)) &&
      (!category || productCategorySlugs(p.slug).includes(category)) &&
      (!featured || p.isFeatured),
  )
  return HttpResponse.json({
    items: items.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    totalCount: items.length,
    totalPages: Math.ceil(items.length / pageSize),
  })
}

export const handlers = [
  http.get(api('/api/categories'), () => {
    count('GET /api/categories')
    return HttpResponse.json(categories)
  }),

  http.get(api('/api/products/filters'), ({ request }) => {
    count('GET /api/products/filters')
    const category = new URL(request.url).searchParams.get('category') ?? undefined
    if (category && !categoryExists(category)) return apiError(404, 'categoryNotFound', 'Category not found.')
    return HttpResponse.json(filterOptions(category))
  }),

  http.get(api('/api/products/:slug'), ({ params }) => {
    count('GET /api/products/:slug')
    const details = productDetails(String(params.slug))
    return details ? HttpResponse.json(details) : apiError(404, 'productNotFound', 'Product not found.')
  }),

  http.get(api('/api/products'), ({ request }) => {
    count('GET /api/products')
    return listProducts(new URL(request.url))
  }),

  http.post(api('/api/auth/login'), () => {
    count('POST /api/auth/login')
    return HttpResponse.json(authResponse(customerUser))
  }),

  http.post(api('/api/auth/register'), () => {
    count('POST /api/auth/register')
    return HttpResponse.json(authResponse(customerUser), { status: 201 })
  }),

  http.post(api('/api/auth/refresh'), () => {
    count('POST /api/auth/refresh')
    return HttpResponse.json(authResponse(customerUser, { refreshToken: 'refresh-rotated' }))
  }),

  http.post(api('/api/auth/logout'), () => {
    count('POST /api/auth/logout')
    return new HttpResponse(null, { status: 204 })
  }),

  http.get(api('/api/auth/me'), ({ request }) => {
    count('GET /api/auth/me')
    if (!request.headers.get('authorization')?.startsWith('Bearer ')) {
      return apiError(401, 'unauthorized', 'Authentication is required.')
    }
    return HttpResponse.json(customerUser)
  }),
]
