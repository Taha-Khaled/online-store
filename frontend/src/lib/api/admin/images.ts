import 'server-only'
import { apiFetch } from '../client'
import type { AdminImage } from './types'

// Admin product images (004 contract "Images"). Errors are thrown as `ApiError`.

/** Multipart: `file`, optional `colorId`, optional `isMain`. The API checks the content. */
export function uploadImage(productId: number, form: FormData): Promise<AdminImage> {
  return apiFetch<AdminImage>(`/api/admin/products/${productId}/images`, { method: 'POST', formData: form, auth: true })
}

export interface ImageUpdate {
  isMain?: true
  displayOrder?: number
}

export function updateImage(imageId: number, update: ImageUpdate): Promise<AdminImage> {
  return apiFetch<AdminImage>(`/api/admin/images/${imageId}`, { method: 'PATCH', body: update, auth: true })
}

/** Promotes the next main image; deactivates the product when it was its last image (204). */
export async function deleteImage(imageId: number): Promise<void> {
  await apiFetch<void>(`/api/admin/images/${imageId}`, { method: 'DELETE', auth: true })
}
