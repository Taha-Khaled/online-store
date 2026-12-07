import 'server-only'
import { apiFetch } from '../client'
import type { AdminCategory } from './types'

// Admin categories (004 contract "Categories"). The tree itself comes from the lookups.

export function createCategory(name: string, parentId: number | null): Promise<AdminCategory> {
  return apiFetch<AdminCategory>('/api/admin/categories', { method: 'POST', body: { name, parentId }, auth: true })
}

/** The slug and the parent stay as they are. */
export function renameCategory(categoryId: number, name: string): Promise<AdminCategory> {
  return apiFetch<AdminCategory>(`/api/admin/categories/${categoryId}`, { method: 'PUT', body: { name }, auth: true })
}

/** 409 `categoryInUse` while it has products or children. */
export async function deleteCategory(categoryId: number): Promise<void> {
  await apiFetch<void>(`/api/admin/categories/${categoryId}`, { method: 'DELETE', auth: true })
}
