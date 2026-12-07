import { z } from 'zod'
import type { AdminProductSort } from '@/lib/api/admin/types'

// The admin product list's state lives in the URL (specs/007-frontend-admin/data-model.md "URL
// state" `/admin/products`; research R11). Each value falls back to its default on its own.

export const ADMIN_PRODUCT_SORTS = ['newest', 'nameAsc', 'nameDesc', 'priceAsc', 'priceDesc'] as const satisfies readonly AdminProductSort[]
export const DEFAULT_ADMIN_SORT: AdminProductSort = 'newest'

/** Also the parameters for GET /api/admin/products (unset values are not sent). */
export interface AdminProductListQuery {
  search?: string
  categoryId?: number
  active?: boolean
  featured?: boolean
  lowStock?: boolean
  sort: AdminProductSort
  page: number
}

type RawSearchParams = Record<string, string | string[] | undefined>

const MAX_ID = 2_147_483_647

const searchSchema = z.string().trim().min(1).max(100).optional().catch(undefined)
const idSchema = z
  .string()
  .regex(/^[1-9]\d{0,9}$/)
  .transform(Number)
  .pipe(z.number().max(MAX_ID))
  .optional()
  .catch(undefined)
const flagSchema = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional()
  .catch(undefined)
const sortSchema = z.enum(ADMIN_PRODUCT_SORTS).catch(DEFAULT_ADMIN_SORT)
const pageSchema = z.coerce.number().int().min(1).max(MAX_ID).catch(1)

function first(params: RawSearchParams, key: string): string | undefined {
  const value = params[key]
  return Array.isArray(value) ? value[0] : value
}

export function parseAdminProductQuery(params: RawSearchParams): AdminProductListQuery {
  return {
    search: searchSchema.parse(first(params, 'search')),
    categoryId: idSchema.parse(first(params, 'categoryId')),
    active: flagSchema.parse(first(params, 'active')),
    featured: flagSchema.parse(first(params, 'featured')),
    lowStock: flagSchema.parse(first(params, 'lowStock')),
    sort: sortSchema.parse(first(params, 'sort')),
    page: pageSchema.parse(first(params, 'page')),
  }
}

function setFlag(params: URLSearchParams, key: string, value: boolean | undefined) {
  if (value !== undefined) params.set(key, String(value))
}

/** `/admin/products` link for a query: defaults omitted, every other value kept. */
export function adminProductsHref(query: AdminProductListQuery): string {
  const params = new URLSearchParams()
  if (query.search) params.set('search', query.search)
  if (query.categoryId !== undefined) params.set('categoryId', String(query.categoryId))
  setFlag(params, 'active', query.active)
  setFlag(params, 'featured', query.featured)
  setFlag(params, 'lowStock', query.lowStock)
  if (query.sort !== DEFAULT_ADMIN_SORT) params.set('sort', query.sort)
  if (query.page !== 1) params.set('page', String(query.page))
  const search = params.toString()
  return search ? `/admin/products?${search}` : '/admin/products'
}
