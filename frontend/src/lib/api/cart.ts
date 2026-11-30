import 'server-only'
import { apiFetch } from './client'
import type { Cart, MergeResult } from './types'

// The customer's server cart (specs/003-backend-shopping/contracts/api.md "Cart"). Every call needs
// a Customer session; errors are thrown as `ApiError`.

export interface CartEntry {
  variantId: number
  quantity: number
}

export function getCart(): Promise<Cart> {
  return apiFetch<Cart>('/api/cart', { auth: true })
}

export function addCartItem(entry: CartEntry): Promise<Cart> {
  return apiFetch<Cart>('/api/cart/items', { method: 'POST', body: entry, auth: true })
}

export function updateCartItem(itemId: number, quantity: number): Promise<Cart> {
  return apiFetch<Cart>(`/api/cart/items/${itemId}`, { method: 'PUT', body: { quantity }, auth: true })
}

export function removeCartItem(itemId: number): Promise<Cart> {
  return apiFetch<Cart>(`/api/cart/items/${itemId}`, { method: 'DELETE', auth: true })
}

export async function clearCart(): Promise<void> {
  await apiFetch<void>('/api/cart', { method: 'DELETE', auth: true })
}

/**
 * Merges guest lines into the cart of the user who just logged in. The new access token is passed
 * explicitly: the session cookies written by the same action are not read back (research R4).
 */
export function mergeCart(items: readonly CartEntry[], accessToken: string): Promise<MergeResult> {
  return apiFetch<MergeResult>('/api/cart/merge', { method: 'POST', body: { items }, accessToken })
}
