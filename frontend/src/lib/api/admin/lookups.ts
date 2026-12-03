import 'server-only'
import { apiFetch } from '../client'
import type { Lookups } from './types'

/** Colors, sizes and the category tree for the admin forms (004 contract "Lookups"). */
export function getLookups(): Promise<Lookups> {
  return apiFetch<Lookups>('/api/admin/lookups', { auth: true })
}
