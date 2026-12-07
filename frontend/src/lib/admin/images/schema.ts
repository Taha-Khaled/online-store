import { z } from 'zod'

// Image changes with the API's rules (specs/007-frontend-admin/data-model.md "Form models": Image
// update `isMain`, `displayOrder`). Used by the image card in the browser and again by the action.

export const MAX_DISPLAY_ORDER = 1_000
const DISPLAY_ORDER_MESSAGE = 'Display order must be between 1 and 1,000.'

export const displayOrderSchema = z
  .number({ error: 'Enter the display order.' })
  .int('Display order must be a whole number.')
  .min(1, DISPLAY_ORDER_MESSAGE)
  .max(MAX_DISPLAY_ORDER, DISPLAY_ORDER_MESSAGE)

/** One change at least: making the image main (unsetting is not offered) and/or a new order. */
export const imageUpdateSchema = z
  .object({
    isMain: z.literal(true).optional(),
    displayOrder: displayOrderSchema.optional(),
  })
  .refine((update) => update.isMain !== undefined || update.displayOrder !== undefined, { message: 'Choose a change to save.' })

export type ImageUpdateValues = z.infer<typeof imageUpdateSchema>
