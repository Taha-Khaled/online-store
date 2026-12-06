'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { CHECK_FIELDS_MESSAGE, type AdminActionFailure, type AdminActionResult, type CodeMessages, invalidInput, toFailure } from '@/lib/admin/action-result'
import { createProduct, setProductStatus, updateProduct } from '@/lib/api/admin/products'
import type { AdminProductDetails, ProductNotReadyDetails } from '@/lib/api/admin/types'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { isApiError } from '@/lib/api/errors'
import { PRODUCT_FIELDS, productSchema, toSaveProductInput } from './schema'

// Product details and status (specs/007-frontend-admin/contracts/server-actions.md "Products").

const NEW_PRODUCT_PATH = '/admin/products/new'
const MAX_ID = 2_147_483_647

const PRODUCT_GONE_MESSAGE = 'This product no longer exists.'
const NOT_READY_MESSAGE = 'Add at least one variant and one image before activating.'
const DEACTIVATED_NOTICE = 'The product is no longer shown in the store.'

const PRODUCT_MESSAGES: CodeMessages = {
  validationFailed: CHECK_FIELDS_MESSAGE,
  slugAlreadyExists: { field: 'slug', message: 'This slug is already used by another product.' },
  productNotFound: PRODUCT_GONE_MESSAGE,
}

const idSchema = z.number().int().min(1).max(MAX_ID)
const statusSchema = z.object({ productId: idSchema, active: z.boolean() })

const editPath = (productId: number) => `/admin/products/${productId}`

/** Maps a failed API call; a 401 ends the session and comes back to `path`. Non-API errors are rethrown. */
function apiFailure(error: unknown, path: string): AdminActionFailure {
  if (!isApiError(error)) throw error
  if (error.status === 401) redirect(`/auth/session-ended?returnUrl=${encodeURIComponent(path)}`)
  return toFailure(error, PRODUCT_MESSAGES, PRODUCT_FIELDS)
}

/** Creates the product (it starts inactive) and opens its edit page. */
export async function createProductAction(input: unknown): Promise<AdminActionFailure> {
  const parsed = productSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)

  let product: AdminProductDetails
  try {
    product = await createProduct(toSaveProductInput(parsed.data))
  } catch (error) {
    return apiFailure(error, NEW_PRODUCT_PATH)
  }

  revalidatePath('/', 'layout')
  redirect(editPath(product.id))
}

/** Saves the details; an empty slug keeps the current one (research R1). */
export async function updateProductAction(productId: number, input: unknown): Promise<AdminActionResult> {
  if (!idSchema.safeParse(productId).success) return { ok: false, message: GENERIC_ERROR_MESSAGE }
  const parsed = productSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)

  try {
    await updateProduct(productId, toSaveProductInput(parsed.data))
  } catch (error) {
    return apiFailure(error, editPath(productId))
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}

/** Activates or deactivates; activation of a product without variants or images names what is missing. */
export async function setProductStatusAction(input: unknown): Promise<AdminActionResult> {
  const parsed = statusSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR_MESSAGE }
  const { productId, active } = parsed.data

  try {
    await setProductStatus(productId, active)
  } catch (error) {
    if (isApiError(error) && error.code === 'productNotReady') {
      const details = error.details as Partial<ProductNotReadyDetails> | undefined
      return { ok: false, message: NOT_READY_MESSAGE, missing: { variants: !details?.hasVariants, images: !details?.hasImages } }
    }
    return apiFailure(error, editPath(productId))
  }

  revalidatePath('/', 'layout')
  return active ? { ok: true } : { ok: true, notice: DEACTIVATED_NOTICE }
}
