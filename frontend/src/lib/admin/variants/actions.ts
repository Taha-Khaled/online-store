'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { Dictionary } from '@/i18n/dictionaries/en'
import { interpolate } from '@/i18n/format'
import { getI18n } from '@/i18n/server'
import { type AdminActionResult, type CodeMessages, invalidInput } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { isUrlId } from '@/lib/admin/id'
import { getAdminProduct } from '@/lib/api/admin/products'
import type { StockChangedDetails } from '@/lib/api/admin/types'
import { addVariant, deleteVariant, updateVariantStock } from '@/lib/api/admin/variants'
import { isApiError } from '@/lib/api/errors'
import { createNewVariantSchema, createStockEditSchema, NEW_VARIANT_FIELDS } from './schema'

// Variants and stock (specs/007-frontend-admin/contracts/server-actions.md "Variants"; research R7,
// R8), with messages in the visitor's language. Each input also carries the product id: it names the
// page to come back to after a 401, so it must pass the same id rule as the address (`parseId`)
// before it is put in that path.

function addMessages(t: Dictionary): CodeMessages {
  return {
    validationFailed: t.errors.validationFailed,
    variantAlreadyExists: t.admin.variants.messages.alreadyExists,
    productNotFound: t.admin.products.messages.gone,
  }
}

function stockMessages(t: Dictionary): CodeMessages {
  return { validationFailed: t.errors.validationFailed, variantNotFound: t.admin.variants.messages.gone }
}

function deleteMessages(t: Dictionary): CodeMessages {
  const m = t.admin.variants.messages
  return { variantInUse: m.inUse, stockChanged: m.tryAgain, variantNotFound: m.gone, productNotFound: t.admin.products.messages.gone }
}

const productIdSchema = z.object({ productId: z.number().refine(isUrlId) })
const deleteSchema = z.object({ variantId: z.number().int().min(1).max(2_147_483_647) }).extend(productIdSchema.shape)

const editPath = (productId: number) => `/admin/products/${productId}`

function isStockChanged(details: unknown): details is StockChangedDetails {
  const value = details as Partial<StockChangedDetails> | undefined
  return typeof value?.stock === 'number' && typeof value.version === 'string'
}

/** Adds a color and size with its starting stock. */
export async function addVariantAction(input: unknown): Promise<AdminActionResult> {
  const { t } = await getI18n()
  const parsed = createNewVariantSchema(t.admin.variants.validation).extend(productIdSchema.shape).safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, t.errors)
  const { productId, ...variant } = parsed.data

  try {
    await addVariant(productId, variant)
  } catch (error) {
    return apiFailure(error, editPath(productId), addMessages(t), NEW_VARIANT_FIELDS, t.errors)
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
  const { t } = await getI18n()
  const parsed = createStockEditSchema(t.admin.variants.validation).extend(productIdSchema.shape).safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, t.errors)
  const { productId, variantId, stock, version } = parsed.data

  try {
    await updateVariantStock(variantId, stock, version)
  } catch (error) {
    if (isApiError(error) && error.code === 'stockChanged' && isStockChanged(error.details)) {
      const current = error.details
      return {
        ok: false,
        message: interpolate(t.admin.variants.stock.changed, { stock: current.stock }),
        conflict: { currentStock: current.stock, version: current.version },
      }
    }
    return apiFailure(error, editPath(productId), stockMessages(t), ['stock'], t.errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}

/**
 * Deletes a variant. The API answers 204 without a body, so the product is read before and after
 * to tell the admin when its last variant took it out of the store (research R7).
 */
export async function deleteVariantAction(input: unknown): Promise<AdminActionResult> {
  const { t } = await getI18n()
  const parsed = deleteSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: t.errors.generic }
  const { productId, variantId } = parsed.data

  let deactivated: boolean
  try {
    const before = await getAdminProduct(productId)
    if (!before) return { ok: false, message: t.admin.products.messages.gone }
    await deleteVariant(variantId)
    const after = await getAdminProduct(productId)
    deactivated = before.isActive && after?.isActive === false
  } catch (error) {
    return apiFailure(error, editPath(productId), deleteMessages(t), [], t.errors)
  }

  revalidatePath('/', 'layout')
  return deactivated ? { ok: true, notice: t.admin.variants.messages.lastVariant } : { ok: true }
}
