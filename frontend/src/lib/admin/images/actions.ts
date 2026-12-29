'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { Dictionary } from '@/i18n/dictionaries/en'
import { getI18n } from '@/i18n/server'
import { type AdminActionResult, type CodeMessages, invalidInput } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { isUrlId } from '@/lib/admin/id'
import { deleteImage, updateImage } from '@/lib/api/admin/images'
import { getAdminProduct } from '@/lib/api/admin/products'
import { createImageUpdateSchema } from './schema'

// Image changes (specs/007-frontend-admin/contracts/server-actions.md "Images"; research R7), with
// messages in the visitor's language. Uploads go through the upload route instead
// (contracts/upload.md). Each input carries the product id, which names the page to come back to
// after a 401, so it passes `parseId` first.

function imageMessages(t: Dictionary): CodeMessages {
  const m = t.admin.images.messages
  return { imageConflict: m.tryAgain, imageNotFound: m.imageGone, productNotFound: t.admin.products.messages.gone }
}

const idsSchema = z.object({ productId: z.number().refine(isUrlId), imageId: z.number().refine(isUrlId) })

const editPath = (productId: number) => `/admin/products/${productId}`

/** Makes the image its group's main image and/or changes its display order. */
export async function updateImageAction(input: unknown): Promise<AdminActionResult> {
  const { t } = await getI18n()
  const parsed = z.intersection(idsSchema, createImageUpdateSchema(t.admin.images.validation)).safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, t.errors)
  const { productId, imageId, isMain, displayOrder } = parsed.data

  try {
    await updateImage(imageId, { isMain, displayOrder })
  } catch (error) {
    return apiFailure(error, editPath(productId), imageMessages(t), ['displayOrder'], t.errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}

/**
 * Deletes an image. The API answers 204 without a body, so the product is read before and after
 * to tell the admin when its last image took it out of the store (research R7).
 */
export async function deleteImageAction(input: unknown): Promise<AdminActionResult> {
  const { t } = await getI18n()
  const parsed = idsSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: t.errors.generic }
  const { productId, imageId } = parsed.data

  let deactivated: boolean
  try {
    const before = await getAdminProduct(productId)
    if (!before) return { ok: false, message: t.admin.products.messages.gone }
    await deleteImage(imageId)
    const after = await getAdminProduct(productId)
    deactivated = before.isActive && after?.isActive === false
  } catch (error) {
    return apiFailure(error, editPath(productId), imageMessages(t), [], t.errors)
  }

  revalidatePath('/', 'layout')
  return deactivated ? { ok: true, notice: t.admin.images.messages.lastImage } : { ok: true }
}
