'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { type AdminActionResult, CHECK_FIELDS_MESSAGE, type CodeMessages, invalidInput } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { parseId } from '@/lib/admin/id'
import { getAdminProduct } from '@/lib/api/admin/products'
import type { StockChangedDetails } from '@/lib/api/admin/types'
import { addVariant, deleteVariant, updateVariantStock } from '@/lib/api/admin/variants'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { isApiError } from '@/lib/api/errors'
import { NEW_VARIANT_FIELDS, newVariantSchema, stockEditSchema } from './schema'

// Variants and stock (specs/007-frontend-admin/contracts/server-actions.md "Variants"; research R7,
// R8). Each input also carries the product id: it names the page to come back to after a 401, so it
// must pass the same id rule as the address (`parseId`) before it is put in that path.

const PRODUCT_GONE_MESSAGE = 'This product no longer exists.'
const VARIANT_GONE_MESSAGE = 'This variant no longer exists.'
const LAST_VARIANT_NOTICE = "That was the product's last variant, so the product was deactivated."

const ADD_MESSAGES: CodeMessages = {
  validationFailed: CHECK_FIELDS_MESSAGE,
  variantAlreadyExists: 'This product already has that color and size.',
  productNotFound: PRODUCT_GONE_MESSAGE,
}
const STOCK_MESSAGES: CodeMessages = {
  validationFailed: CHECK_FIELDS_MESSAGE,
  variantNotFound: VARIANT_GONE_MESSAGE,
}
const DELETE_MESSAGES: CodeMessages = {
  variantInUse: "This variant has been ordered, so it can't be deleted. Set its stock to 0 instead.",
  stockChanged: 'Please try again.',
  variantNotFound: VARIANT_GONE_MESSAGE,
  productNotFound: PRODUCT_GONE_MESSAGE,
}

const isUrlId = (id: number) => parseId(String(id)) === id
const productIdSchema = z.object({ productId: z.number().refine(isUrlId) })
const addSchema = newVariantSchema.extend(productIdSchema.shape)
const stockInputSchema = stockEditSchema.extend(productIdSchema.shape)
const deleteSchema = stockEditSchema.pick({ variantId: true }).extend(productIdSchema.shape)

const editPath = (productId: number) => `/admin/products/${productId}`

function isStockChanged(details: unknown): details is StockChangedDetails {
  const value = details as Partial<StockChangedDetails> | undefined
  return typeof value?.stock === 'number' && typeof value.version === 'string'
}

/** Adds a color and size with its starting stock. */
export async function addVariantAction(input: unknown): Promise<AdminActionResult> {
  const parsed = addSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)
  const { productId, ...variant } = parsed.data

  try {
    await addVariant(productId, variant)
  } catch (error) {
    return apiFailure(error, editPath(productId), ADD_MESSAGES, NEW_VARIANT_FIELDS)
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}

/**
 * Saves the stock with the version the page loaded. When a sale changed it meanwhile, nothing is
 * saved: the result carries the current stock and version, so the admin can apply their number
 * again on purpose (FR-019, SC-003). Nothing is retried here.
 */
export async function updateStockAction(input: unknown): Promise<AdminActionResult> {
  const parsed = stockInputSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)
  const { productId, variantId, stock, version } = parsed.data

  try {
    await updateVariantStock(variantId, stock, version)
  } catch (error) {
    if (isApiError(error) && error.code === 'stockChanged' && isStockChanged(error.details)) {
      const current = error.details
      return {
        ok: false,
        message: `Stock changed to ${current.stock} since you opened this page.`,
        conflict: { currentStock: current.stock, version: current.version },
      }
    }
    return apiFailure(error, editPath(productId), STOCK_MESSAGES, ['stock'])
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}

/**
 * Deletes a variant. The API answers 204 without a body, so the product is read before and after
 * to tell the admin when its last variant took it out of the store (research R7).
 */
export async function deleteVariantAction(input: unknown): Promise<AdminActionResult> {
  const parsed = deleteSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR_MESSAGE }
  const { productId, variantId } = parsed.data

  let deactivated: boolean
  try {
    const before = await getAdminProduct(productId)
    if (!before) return { ok: false, message: PRODUCT_GONE_MESSAGE }
    await deleteVariant(variantId)
    const after = await getAdminProduct(productId)
    deactivated = before.isActive && after?.isActive === false
  } catch (error) {
    return apiFailure(error, editPath(productId), DELETE_MESSAGES)
  }

  revalidatePath('/', 'layout')
  return deactivated ? { ok: true, notice: LAST_VARIANT_NOTICE } : { ok: true }
}
