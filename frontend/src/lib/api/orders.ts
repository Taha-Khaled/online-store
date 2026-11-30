import 'server-only'
import { apiFetch } from './client'
import { isApiError } from './errors'
import type { OrderDetails, OrderSummary, PagedResult, PlaceOrderInput } from './types'

// The customer's own orders (specs/003-backend-shopping/contracts/api.md "Orders"). Every call
// needs a Customer session; errors are thrown as `ApiError`.

/** Orders per page in "My orders" (spec FR-029). */
export const ORDERS_PAGE_SIZE = 10

/** Checkout: creates the order from the server cart. */
export function placeOrder(input: PlaceOrderInput): Promise<OrderDetails> {
  return apiFetch<OrderDetails>('/api/orders', { method: 'POST', body: input, auth: true })
}

export function getOrders(page: number): Promise<PagedResult<OrderSummary>> {
  return apiFetch<PagedResult<OrderSummary>>('/api/orders', {
    query: { page, pageSize: ORDERS_PAGE_SIZE },
    auth: true,
  })
}

/** Null for an unknown order or another customer's (404 `orderNotFound`). */
export async function getOrder(id: number): Promise<OrderDetails | null> {
  try {
    return await apiFetch<OrderDetails>(`/api/orders/${id}`, { auth: true })
  } catch (error) {
    if (isApiError(error) && error.code === 'orderNotFound') return null
    throw error
  }
}

export function cancelOrder(id: number): Promise<OrderDetails> {
  return apiFetch<OrderDetails>(`/api/orders/${id}/cancel`, { method: 'POST', auth: true })
}
