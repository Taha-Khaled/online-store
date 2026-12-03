import 'server-only'
import { apiFetch } from '../client'
import type { AdminVariant } from './types'

// Admin variants and stock (004 contract "Variants"). Errors are thrown as `ApiError`.

export interface NewVariantInput {
  colorId: number
  sizeId: number
  stock: number
}

export function addVariant(productId: number, input: NewVariantInput): Promise<AdminVariant> {
  return apiFetch<AdminVariant>(`/api/admin/products/${productId}/variants`, { method: 'POST', body: input, auth: true })
}

/** Sends the version the admin loaded; 409 `stockChanged` carries the current stock and version. */
export function updateVariantStock(variantId: number, stock: number, version: string): Promise<AdminVariant> {
  return apiFetch<AdminVariant>(`/api/admin/variants/${variantId}`, {
    method: 'PUT',
    body: { stock, version },
    auth: true,
  })
}

/** Deactivates the product when it was its last variant and it was active (204, no body). */
export async function deleteVariant(variantId: number): Promise<void> {
  await apiFetch<void>(`/api/admin/variants/${variantId}`, { method: 'DELETE', auth: true })
}
