import 'server-only'
import { apiFetch } from '../client'
import { isApiError } from '../errors'
import type { PagedResult } from '../types'
import type { AdminProductDetails, AdminProductListItem, AdminProductSort, SaveProductInput } from './types'

// Admin products (specs/004-backend-admin/contracts/api.md "Products"). Admin session required;
// errors are thrown as `ApiError`.

export interface AdminProductQuery {
  search?: string
  categoryId?: number
  active?: boolean
  featured?: boolean
  lowStock?: boolean
  sort?: AdminProductSort
  page?: number
}

/** Rows per page in the admin product list (the API's default). */
export const ADMIN_PAGE_SIZE = 20

export function getAdminProducts(query: AdminProductQuery = {}): Promise<PagedResult<AdminProductListItem>> {
  return apiFetch<PagedResult<AdminProductListItem>>('/api/admin/products', {
    query: { ...query, pageSize: ADMIN_PAGE_SIZE },
    auth: true,
  })
}

/** Null for an unknown product (404 `productNotFound`). */
export async function getAdminProduct(id: number): Promise<AdminProductDetails | null> {
  try {
    return await apiFetch<AdminProductDetails>(`/api/admin/products/${id}`, { auth: true })
  } catch (error) {
    if (isApiError(error) && error.code === 'productNotFound') return null
    throw error
  }
}

/** New products start inactive. */
export function createProduct(input: SaveProductInput): Promise<AdminProductDetails> {
  return apiFetch<AdminProductDetails>('/api/admin/products', { method: 'POST', body: input, auth: true })
}

/** A null slug keeps the current one (it is never regenerated from the name). */
export function updateProduct(id: number, input: SaveProductInput): Promise<AdminProductDetails> {
  return apiFetch<AdminProductDetails>(`/api/admin/products/${id}`, { method: 'PUT', body: input, auth: true })
}

export function setProductStatus(id: number, active: boolean): Promise<AdminProductDetails> {
  return apiFetch<AdminProductDetails>(`/api/admin/products/${id}/status`, {
    method: 'PATCH',
    body: { active },
    auth: true,
  })
}
