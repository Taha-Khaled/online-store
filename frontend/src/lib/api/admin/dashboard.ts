import 'server-only'
import { apiFetch } from '../client'
import type { DashboardStats } from './types'

/** The dashboard for a UTC range (`from` inclusive, `to` exclusive, at most 366 days). */
export function getDashboard(fromUtc: string, toUtc: string): Promise<DashboardStats> {
  return apiFetch<DashboardStats>('/api/admin/dashboard', { query: { from: fromUtc, to: toUtc }, auth: true })
}
