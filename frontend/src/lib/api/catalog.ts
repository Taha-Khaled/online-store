import 'server-only'
import { unstable_rethrow } from 'next/navigation'
import { apiFetch } from './client'
import { isApiError } from './errors'
import type {
  CategoryNode,
  FilterOptions,
  PagedResult,
  ProductDetails,
  ProductSort,
  ProductSummary,
} from './types'

/** Query parameters of GET /api/products (002 contract). */
export interface ProductListParams {
  search?: string
  category?: string
  color?: readonly string[]
  size?: readonly string[]
  minPrice?: number
  maxPrice?: number
  featured?: boolean
  sort?: ProductSort
  page?: number
  pageSize?: number
}

export function getCategories(): Promise<CategoryNode[]> {
  return apiFetch<CategoryNode[]>('/api/categories')
}

/** The category tree, or none when it cannot be loaded: navigation must never break a page. */
export async function getCategoriesOrEmpty(): Promise<CategoryNode[]> {
  try {
    return await getCategories()
  } catch (error) {
    unstable_rethrow(error)
    return []
  }
}

/** Throws `ApiError` `categoryNotFound` for an unknown category. */
export function getProducts(params: ProductListParams = {}): Promise<PagedResult<ProductSummary>> {
  return apiFetch<PagedResult<ProductSummary>>('/api/products', {
    query: {
      ...params,
      // The API's default is "all products"; only send the flag when it narrows the list.
      featured: params.featured ? true : undefined,
    },
  })
}

/** Null for an unknown or inactive product (404 `productNotFound`). */
export async function getProduct(slug: string): Promise<ProductDetails | null> {
  try {
    return await apiFetch<ProductDetails>(`/api/products/${encodeURIComponent(slug)}`)
  } catch (error) {
    if (isApiError(error) && error.code === 'productNotFound') return null
    throw error
  }
}

/** Throws `ApiError` `categoryNotFound` for an unknown category. */
export function getFilterOptions(category?: string): Promise<FilterOptions> {
  return apiFetch<FilterOptions>('/api/products/filters', { query: { category } })
}
