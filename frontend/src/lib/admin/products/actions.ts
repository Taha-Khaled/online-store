'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import type { Dictionary } from '@/i18n/dictionaries/en'
import { getI18n } from '@/i18n/server'
import { type AdminActionFailure, type AdminActionResult, type CodeMessages, invalidInput } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { createProduct, setProductStatus, updateProduct } from '@/lib/api/admin/products'
import type { AdminProductDetails, ProductNotReadyDetails } from '@/lib/api/admin/types'
import { isApiError } from '@/lib/api/errors'
import { createProductSchema, PRODUCT_FIELDS, toSaveProductInput } from './schema'

// Product details and status (specs/007-frontend-admin/contracts/server-actions.md "Products"), with
// messages in the visitor's language.

const NEW_PRODUCT_PATH = '/admin/products/new'
const MAX_ID = 2_147_483_647

function productMessages(t: Dictionary): CodeMessages {
  const m = t.admin.products.messages
  return {
    validationFailed: t.errors.validationFailed,
    slugAlreadyExists: { field: 'slug', message: m.slugTaken },
    productNotFound: m.gone,
  }
}

const idSchema = z.number().int().min(1).max(MAX_ID)
const statusSchema = z.object({ productId: idSchema, active: z.boolean() })

const editPath = (productId: number) => `/admin/products/${productId}`

/** Creates the product (it starts inactive) and opens its edit page. */
export async function createProductAction(input: unknown): Promise<AdminActionFailure> {
  const { t } = await getI18n()
  const parsed = createProductSchema(t.admin.products.validation).safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, t.errors)

  let product: AdminProductDetails
  try {
    product = await createProduct(toSaveProductInput(parsed.data))
  } catch (error) {
    return apiFailure(error, NEW_PRODUCT_PATH, productMessages(t), PRODUCT_FIELDS, t.errors)
  }

  revalidatePath('/', 'layout')
  redirect(editPath(product.id))
}

/** Saves the details; an empty slug keeps the current one (research R1). */
export async function updateProductAction(productId: number, input: unknown): Promise<AdminActionResult> {
  const { t } = await getI18n()
  if (!idSchema.safeParse(productId).success) return { ok: false, message: t.errors.generic }
  const parsed = createProductSchema(t.admin.products.validation).safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, t.errors)

  try {
    await updateProduct(productId, toSaveProductInput(parsed.data))
  } catch (error) {
    return apiFailure(error, editPath(productId), productMessages(t), PRODUCT_FIELDS, t.errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}

/** Activates or deactivates; activation of a product without variants or images names what is missing. */
export async function setProductStatusAction(input: unknown): Promise<AdminActionResult> {
  const { t } = await getI18n()
  const parsed = statusSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: t.errors.generic }
  const { productId, active } = parsed.data
  const m = t.admin.products.messages

  try {
    await setProductStatus(productId, active)
  } catch (error) {
    if (isApiError(error) && error.code === 'productNotReady') {
      const details = error.details as Partial<ProductNotReadyDetails> | undefined
      return { ok: false, message: m.notReady, missing: { variants: !details?.hasVariants, images: !details?.hasImages } }
    }
    return apiFailure(error, editPath(productId), productMessages(t), PRODUCT_FIELDS, t.errors)
  }

  revalidatePath('/', 'layout')
  return active ? { ok: true } : { ok: true, notice: m.deactivated }
}
