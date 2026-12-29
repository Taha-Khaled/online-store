import { z } from 'zod'
import { adminEn } from '@/i18n/dictionaries/admin-en'

// Image changes with the API's rules (specs/007-frontend-admin/data-model.md "Form models": Image
// update `isMain`, `displayOrder`). Used by the image card in the browser and again by the action,
// each with the messages of the visitor's language (008 research R7).

export const MAX_DISPLAY_ORDER = 1_000

export type ImageValidationMessages = typeof adminEn.images.validation

export function createDisplayOrderSchema(m: ImageValidationMessages) {
  return z.number({ error: m.orderRequired }).int(m.orderWhole).min(1, m.orderRange).max(MAX_DISPLAY_ORDER, m.orderRange)
}

/** One change at least: making the image main (unsetting is not offered) and/or a new order. */
export function createImageUpdateSchema(m: ImageValidationMessages) {
  return z
    .object({
      isMain: z.literal(true).optional(),
      displayOrder: createDisplayOrderSchema(m).optional(),
    })
    .refine((update) => update.isMain !== undefined || update.displayOrder !== undefined, { message: m.chooseChange })
}

/** The English schemas. */
export const displayOrderSchema = createDisplayOrderSchema(adminEn.images.validation)
export const imageUpdateSchema = createImageUpdateSchema(adminEn.images.validation)

export type ImageUpdateValues = z.infer<typeof imageUpdateSchema>
