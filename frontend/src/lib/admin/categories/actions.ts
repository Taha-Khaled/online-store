'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { type AdminActionResult, CHECK_FIELDS_MESSAGE, type CodeMessages, invalidInput } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { isUrlId } from '@/lib/admin/id'
import { createCategory, deleteCategory, renameCategory } from '@/lib/api/admin/categories'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'
import { categoryCreateSchema, categoryRenameSchema } from './schema'

// Categories (specs/007-frontend-admin/contracts/server-actions.md "Categories"). After a change the
// whole layout is revalidated, so the store's category menu shows it too.

const CATEGORIES_PATH = '/admin/categories'
const CATEGORY_GONE_MESSAGE = 'This category no longer exists.'

const CREATE_MESSAGES: CodeMessages = {
  validationFailed: CHECK_FIELDS_MESSAGE,
  slugAlreadyExists: { message: 'A category with this slug already exists.', field: 'name' },
}
const RENAME_MESSAGES: CodeMessages = {
  validationFailed: CHECK_FIELDS_MESSAGE,
  categoryNotFound: CATEGORY_GONE_MESSAGE,
}
const DELETE_MESSAGES: CodeMessages = {
  categoryInUse: "This category still has products or subcategories, so it can't be deleted.",
  categoryNotFound: CATEGORY_GONE_MESSAGE,
}

const categoryIdSchema = z.object({ categoryId: z.number().refine(isUrlId) })
const renameSchema = categoryRenameSchema.extend(categoryIdSchema.shape)

/** Creates a top-level category, or a child under a top-level one; the API makes the slug. */
export async function createCategoryAction(input: unknown): Promise<AdminActionResult> {
  const parsed = categoryCreateSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)
  const { name, parentId } = parsed.data

  let slug: string
  try {
    slug = (await createCategory(name, parentId)).slug
  } catch (error) {
    return apiFailure(error, CATEGORIES_PATH, CREATE_MESSAGES, ['name', 'parentId'])
  }

  revalidatePath('/', 'layout')
  return { ok: true, notice: `${name} created with the slug ${slug}.` }
}

/** Renames a category; its slug and parent stay as they are. */
export async function renameCategoryAction(input: unknown): Promise<AdminActionResult> {
  const parsed = renameSchema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error)
  const { categoryId, name } = parsed.data

  let slug: string
  try {
    slug = (await renameCategory(categoryId, name)).slug
  } catch (error) {
    return apiFailure(error, CATEGORIES_PATH, RENAME_MESSAGES, ['name'])
  }

  revalidatePath('/', 'layout')
  return { ok: true, notice: `Renamed to ${name}. The slug stays ${slug}.` }
}

/** Deletes a category that has no products and no subcategories. */
export async function deleteCategoryAction(input: unknown): Promise<AdminActionResult> {
  const parsed = categoryIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR_MESSAGE }

  try {
    await deleteCategory(parsed.data.categoryId)
  } catch (error) {
    return apiFailure(error, CATEGORIES_PATH, DELETE_MESSAGES)
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}
