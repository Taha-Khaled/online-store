import { z } from 'zod'
import { adminEn } from '@/i18n/dictionaries/admin-en'

// Variant forms with the API's rules (specs/007-frontend-admin/data-model.md "Form models": New
// variant `colorId`, `sizeId`, `stock`; Stock edit `variantId`, `stock`, `version`). Used by the
// forms in the browser and again by the Server Actions, each with the messages of the visitor's
// language (008 research R7).

export const MAX_STOCK = 10_000

export type VariantValidationMessages = typeof adminEn.variants.validation

const idSchema = z.number().int().min(1).max(2_147_483_647)

export function createStockSchema(m: VariantValidationMessages) {
  return z.number({ error: m.stockRequired }).int(m.stockWhole).min(0, m.stockRange).max(MAX_STOCK, m.stockRange)
}

export function createNewVariantSchema(m: VariantValidationMessages) {
  return z.object({
    colorId: z.number({ error: m.colorRequired }).pipe(idSchema),
    sizeId: z.number({ error: m.sizeRequired }).pipe(idSchema),
    stock: createStockSchema(m),
  })
}

export function createStockEditSchema(m: VariantValidationMessages) {
  return z.object({
    variantId: idSchema,
    stock: createStockSchema(m),
    /** The version the page loaded, or the one a conflict returned. */
    version: z.string().min(1),
  })
}

/** The English schemas. */
export const stockSchema = createStockSchema(adminEn.variants.validation)
export const newVariantSchema = createNewVariantSchema(adminEn.variants.validation)
export const stockEditSchema = createStockEditSchema(adminEn.variants.validation)

export type NewVariantValues = z.infer<typeof newVariantSchema>
export const NEW_VARIANT_FIELDS: readonly (keyof NewVariantValues)[] = ['colorId', 'sizeId', 'stock']
