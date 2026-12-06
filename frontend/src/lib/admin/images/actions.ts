'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { type AdminActionResult, type CodeMessages, invalidInput } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { parseId } from '@/lib/admin/id'
import { deleteImage, updateImage } from '@/lib/api/admin/images'
import { getAdminProduct } from '@/lib/api/admin/products'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { imageUpdateSchema } from './schema'

// Image changes (specs/007-frontend-admin/contracts/server-actions.md "Images"; research R7).
// Uploads go through the upload route instead (contracts/upload.md). Each input carries the
// product id, which names the page to come back to after a 401, so it passes `parseId` first.

const PRODUCT_GONE_MESSAGE = 'This product no longer exists.'
const LAST_IMAGE_NOTICE = "That was the product's last image, so the product was deactivated."

const IMAGE_MESSAGES: CodeMessages = {
  imageConflict: 'Please try again.',
  imageNotFound: 'This image no longer exists.',
  productNotFound: PRODUCT_GONE_MESSAGE,
}

const isUrlId = (id: number) => parseId(String(id)) === id
const idsSchema = z.object({ productId: z.number().refine(isUrlId), imageId: z.number().refine(isUrlId) })
const updateSchema = z.intersection(idsSchema, imageUpdateSchema)

const editPath = (productId: number) => `/admin/products/${productId}`

/** Makes the image its group's main image and/or changes its display order. */
export async function updateImageAction(input: unknown): Promise<AdminActionResult> {
  const parsed = updateSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)
  const { productId, imageId, isMain, displayOrder } = parsed.data

  try {
    await updateImage(imageId, { isMain, displayOrder })
  } catch (error) {
    return apiFailure(error, editPath(productId), IMAGE_MESSAGES, ['displayOrder'])
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}

/**
 * Deletes an image. The API answers 204 without a body, so the product is read before and after
 * to tell the admin when its last image took it out of the store (research R7).
 */
export async function deleteImageAction(input: unknown): Promise<AdminActionResult> {
  const parsed = idsSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR_MESSAGE }
  const { productId, imageId } = parsed.data

  let deactivated: boolean
  try {
    const before = await getAdminProduct(productId)
    if (!before) return { ok: false, message: PRODUCT_GONE_MESSAGE }
    await deleteImage(imageId)
    const after = await getAdminProduct(productId)
    deactivated = before.isActive && after?.isActive === false
  } catch (error) {
    return apiFailure(error, editPath(productId), IMAGE_MESSAGES)
  }

  revalidatePath('/', 'layout')
  return deactivated ? { ok: true, notice: LAST_IMAGE_NOTICE } : { ok: true }
}
