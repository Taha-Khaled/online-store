import { z } from 'zod'
import type { ProductListParams } from '@/lib/api/catalog'
import type { ProductSort } from '@/lib/api/types'

// The product list's state lives in the URL (research R8; data-model.md "Product list query").
// Each field falls back to its default on its own when its value is invalid.

export const PAGE_SIZE = 12
export const PRODUCT_SORTS = ['newest', 'priceAsc', 'priceDesc', 'nameAsc'] as const satisfies readonly ProductSort[]
export const DEFAULT_SORT: ProductSort = 'newest'

export interface ProductListQuery {
  search?: string
  category?: string
  color: string[]
  size: string[]
  minPrice?: number
  maxPrice?: number
  featured: boolean
  sort: ProductSort
  page: number
}

/** `searchParams` as Next.js passes it to a page, or a URLSearchParams. */
export type RawSearchParams = Record<string, string | string[] | undefined> | URLSearchParams

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

const searchSchema = z.string().trim().min(1).max(100).optional().catch(undefined)
const categorySchema = z.string().regex(SLUG).optional().catch(undefined)
const colorSchema = z.string().trim().min(1).max(50)
const sizeSchema = z.string().trim().min(1).max(20)
const priceSchema = z
  .preprocess((value) => (value === undefined || value === '' ? undefined : Number(value)), z.number().finite().nonnegative().optional())
  .catch(undefined)
const featuredSchema = z.literal('true').transform(() => true).catch(false)
const sortSchema = z.enum(PRODUCT_SORTS).catch(DEFAULT_SORT)
const pageSchema = z.coerce.number().int().min(1).catch(1)

function allValues(params: RawSearchParams, key: string): string[] {
  if (params instanceof URLSearchParams) return params.getAll(key)
  const value = params[key]
  if (value === undefined) return []
  return Array.isArray(value) ? value : [value]
}

function firstValue(params: RawSearchParams, key: string): string | undefined {
  return allValues(params, key)[0]
}

/** Valid, trimmed, de-duplicated values; invalid ones are dropped one by one. */
function validList(values: string[], schema: z.ZodString): string[] {
  const valid = values.flatMap((value) => {
    const result = schema.safeParse(value)
    return result.success ? [result.data] : []
  })
  return [...new Set(valid)]
}

export function parseProductQuery(params: RawSearchParams): ProductListQuery {
  let minPrice = priceSchema.parse(firstValue(params, 'minPrice'))
  let maxPrice = priceSchema.parse(firstValue(params, 'maxPrice'))
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    minPrice = undefined
    maxPrice = undefined
  }

  return {
    search: searchSchema.parse(firstValue(params, 'search')),
    category: categorySchema.parse(firstValue(params, 'category')),
    color: validList(allValues(params, 'color'), colorSchema),
    size: validList(allValues(params, 'size'), sizeSchema),
    minPrice,
    maxPrice,
    featured: featuredSchema.parse(firstValue(params, 'featured')),
    sort: sortSchema.parse(firstValue(params, 'sort')),
    page: pageSchema.parse(firstValue(params, 'page')),
  }
}

/** Canonical search parameters: same names as the API, defaults omitted. */
export function toSearchParams(query: ProductListQuery): URLSearchParams {
  const params = new URLSearchParams()
  if (query.search) params.set('search', query.search)
  if (query.category) params.set('category', query.category)
  for (const color of query.color) params.append('color', color)
  for (const size of query.size) params.append('size', size)
  if (query.minPrice !== undefined) params.set('minPrice', String(query.minPrice))
  if (query.maxPrice !== undefined) params.set('maxPrice', String(query.maxPrice))
  if (query.featured) params.set('featured', 'true')
  if (query.sort !== DEFAULT_SORT) params.set('sort', query.sort)
  if (query.page !== 1) params.set('page', String(query.page))
  return params
}

/** `/products` link for a query. */
export function productsHref(query: ProductListQuery): string {
  const search = toSearchParams(query).toString()
  return search ? `/products?${search}` : '/products'
}

/** `/products` link showing one category. */
export function categoryHref(slug: string): string {
  return productsHref({ ...emptyQuery(), category: slug })
}

/** Applies a change to the filters or sort; any change other than the page goes back to page 1. */
export function updateQuery(query: ProductListQuery, change: Partial<ProductListQuery>): ProductListQuery {
  return { ...query, page: 1, ...change }
}

/** The query with no filters (keeps nothing but defaults). */
export function emptyQuery(): ProductListQuery {
  return parseProductQuery({})
}

/** Parameters for GET /api/products. */
export function toApiParams(query: ProductListQuery): ProductListParams {
  return { ...query, pageSize: PAGE_SIZE }
}
