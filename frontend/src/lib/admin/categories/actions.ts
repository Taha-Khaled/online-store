'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { Dictionary } from '@/i18n/dictionaries/en'
import { interpolate, isolate } from '@/i18n/format'
import { getI18n } from '@/i18n/server'
import { type AdminActionResult, type CodeMessages, invalidInput } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { isUrlId } from '@/lib/admin/id'
import { createCategory, deleteCategory, renameCategory } from '@/lib/api/admin/categories'
import { createCategoryCreateSchema, createCategoryRenameSchema } from './schema'

// Categories (specs/007-frontend-admin/contracts/server-actions.md "Categories"), with messages in
// the visitor's language. After a change the whole layout is revalidated, so the store's category
// menu shows it too.

const CATEGORIES_PATH = '/admin/categories'

function createMessages(t: Dictionary): CodeMessages {
  return {
    validationFailed: t.errors.validationFailed,
    slugAlreadyExists: { message: t.admin.categories.messages.slugTaken, field: 'name' },
  }
}

function renameMessages(t: Dictionary): CodeMessages {
  return { validationFailed: t.errors.validationFailed, categoryNotFound: t.admin.categories.messages.gone }
}

function deleteMessages(t: Dictionary): CodeMessages {
  const m = t.admin.categories.messages
  return { categoryInUse: m.inUse, categoryNotFound: m.gone }
}

const categoryIdSchema = z.object({ categoryId: z.number().refine(isUrlId) })

/** Creates a top-level category, or a child under a top-level one; the API makes the slug. */
export async function createCategoryAction(input: unknown): Promise<AdminActionResult> {
  const { t } = await getI18n()
  const parsed = createCategoryCreateSchema(t.admin.categories.validation).safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, t.errors)
  const { name, parentId } = parsed.data

  let slug: string
  try {
    slug = (await createCategory(name, parentId)).slug
  } catch (error) {
    return apiFailure(error, CATEGORIES_PATH, createMessages(t), ['name', 'parentId'], t.errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true, notice: interpolate(t.admin.categories.messages.created, { name: isolate(name), slug: isolate(slug) }) }
}

/** Renames a category; its slug and parent stay as they are. */
export async function renameCategoryAction(input: unknown): Promise<AdminActionResult> {
  const { t } = await getI18n()
  const parsed = createCategoryRenameSchema(t.admin.categories.validation).extend(categoryIdSchema.shape).safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, t.errors)
  const { categoryId, name } = parsed.data

  let slug: string
  try {
    slug = (await renameCategory(categoryId, name)).slug
  } catch (error) {
    return apiFailure(error, CATEGORIES_PATH, renameMessages(t), ['name'], t.errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true, notice: interpolate(t.admin.categories.messages.renamed, { name: isolate(name), slug: isolate(slug) }) }
}

/** Deletes a category that has no products and no subcategories. */
export async function deleteCategoryAction(input: unknown): Promise<AdminActionResult> {
  const { t } = await getI18n()
  const parsed = categoryIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: t.errors.generic }

  try {
    await deleteCategory(parsed.data.categoryId)
  } catch (error) {
    return apiFailure(error, CATEGORIES_PATH, deleteMessages(t), [], t.errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}
