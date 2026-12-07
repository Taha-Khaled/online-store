import { z } from 'zod'
import { slugify } from '../slugify'

// Category forms with the API's rules (specs/007-frontend-admin/data-model.md "Form models":
// Category create `name`, `parentId`; Category rename `name`). Used by the forms in the browser and
// again by the Server Actions. Only top-level categories are offered as parents; the API checks it.

export const CATEGORY_NAME_NEEDS_LETTER_MESSAGE = 'The name needs at least one letter or digit.'

export const categoryNameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required.')
  .min(2, 'Name must be at least 2 characters.')
  .max(100, 'Name must be at most 100 characters.')
  .refine((name) => slugify(name) !== '', CATEGORY_NAME_NEEDS_LETTER_MESSAGE)

export const categoryCreateSchema = z.object({
  name: categoryNameSchema,
  /** Null for a top-level category. */
  parentId: z.number().int().positive('Choose a parent category.').nullable(),
})

export const categoryRenameSchema = z.object({ name: categoryNameSchema })

export type CategoryCreateValues = z.input<typeof categoryCreateSchema>
export type CategoryRenameValues = z.input<typeof categoryRenameSchema>
