import { z } from 'zod'

// Variant forms with the API's rules (specs/007-frontend-admin/data-model.md "Form models": New
// variant `colorId`, `sizeId`, `stock`; Stock edit `variantId`, `stock`, `version`). Used by the
// forms in the browser and again by the Server Actions.

export const MAX_STOCK = 10_000
const STOCK_RANGE_MESSAGE = 'Stock must be between 0 and 10,000.'

export const stockSchema = z
  .number({ error: 'Enter the stock.' })
  .int('Stock must be a whole number.')
  .min(0, STOCK_RANGE_MESSAGE)
  .max(MAX_STOCK, STOCK_RANGE_MESSAGE)

const idSchema = z.number().int().min(1).max(2_147_483_647)

export const newVariantSchema = z.object({
  colorId: z.number({ error: 'Choose a color.' }).pipe(idSchema),
  sizeId: z.number({ error: 'Choose a size.' }).pipe(idSchema),
  stock: stockSchema,
})

export type NewVariantValues = z.infer<typeof newVariantSchema>
export const NEW_VARIANT_FIELDS: readonly (keyof NewVariantValues)[] = ['colorId', 'sizeId', 'stock']

export const stockEditSchema = z.object({
  variantId: idSchema,
  stock: stockSchema,
  /** The version the page loaded, or the one a conflict returned. */
  version: z.string().min(1),
})
