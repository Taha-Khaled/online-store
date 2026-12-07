import 'server-only'
import { apiFetch } from '../client'
import { isApiError } from '../errors'
import type { OrderStatus, PagedResult } from '../types'
import { ADMIN_PAGE_SIZE } from './products'
import type { AdminOrderDetails, AdminOrderSummary } from './types'

// Admin orders (004 contract "Orders"). Admin session required; errors are thrown as `ApiError`.

export interface AdminOrderQuery {
  status?: OrderStatus
  /** Order number or customer email. */
  search?: string
  /** UTC, inclusive. */
  from?: string
  /** UTC, exclusive. */
  to?: string
  page?: number
}

export function getAdminOrders(query: AdminOrderQuery = {}): Promise<PagedResult<AdminOrderSummary>> {
  return apiFetch<PagedResult<AdminOrderSummary>>('/api/admin/orders', {
    query: { ...query, pageSize: ADMIN_PAGE_SIZE },
    auth: true,
  })
}

/** Null for an unknown order (404 `orderNotFound`). */
export async function getAdminOrder(id: number): Promise<AdminOrderDetails | null> {
  try {
    return await apiFetch<AdminOrderDetails>(`/api/admin/orders/${id}`, { auth: true })
  } catch (error) {
    if (isApiError(error) && error.code === 'orderNotFound') return null
    throw error
  }
}

/** Cancelling returns the items' stock. */
export function changeOrderStatus(id: number, status: OrderStatus): Promise<AdminOrderDetails> {
  return apiFetch<AdminOrderDetails>(`/api/admin/orders/${id}/status`, { method: 'PATCH', body: { status }, auth: true })
}
