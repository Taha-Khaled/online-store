import { z } from 'zod'
import { adminEn } from '@/i18n/dictionaries/admin-en'
import { slugify } from '../slugify'

// Category forms with the API's rules (specs/007-frontend-admin/data-model.md "Form models":
// Category create `name`, `parentId`; Category rename `name`). Used by the forms in the browser and
// again by the Server Actions, each with the messages of the visitor's language (008 research R7).
// Only top-level categories are offered as parents; the API checks it.

export type CategoryValidationMessages = typeof adminEn.categories.validation

export const CATEGORY_NAME_NEEDS_LETTER_MESSAGE = adminEn.categories.validation.nameNeedsLetter

export function createCategoryNameSchema(m: CategoryValidationMessages) {
  return z
    .string()
    .trim()
    .min(1, m.nameRequired)
    .min(2, m.nameMin)
    .max(100, m.nameMax)
    .refine((name) => slugify(name) !== '', m.nameNeedsLetter)
}

export function createCategoryCreateSchema(m: CategoryValidationMessages) {
  return z.object({
    name: createCategoryNameSchema(m),
    /** Null for a top-level category. */
    parentId: z.number().int().positive(m.parentRequired).nullable(),
  })
}

export function createCategoryRenameSchema(m: CategoryValidationMessages) {
  return z.object({ name: createCategoryNameSchema(m) })
}

/** The English schemas. */
export const categoryNameSchema = createCategoryNameSchema(adminEn.categories.validation)
export const categoryCreateSchema = createCategoryCreateSchema(adminEn.categories.validation)
export const categoryRenameSchema = createCategoryRenameSchema(adminEn.categories.validation)

export type CategoryCreateValues = z.input<typeof categoryCreateSchema>
export type CategoryRenameValues = z.input<typeof categoryRenameSchema>
