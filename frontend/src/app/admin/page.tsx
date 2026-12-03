import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { BestSellers } from '@/components/admin/dashboard/best-sellers'
import { LowStockList } from '@/components/admin/dashboard/low-stock-list'
import { StatsCards } from '@/components/admin/dashboard/stats-cards'
import { DateRangeForm } from '@/components/admin/date-range-form'
import { Notice } from '@/components/admin/notice'
import { parseDashboardRange } from '@/lib/admin/dashboard/range'
import { getDashboard } from '@/lib/api/admin/dashboard'
import type { DashboardStats } from '@/lib/api/admin/types'
import { isApiError } from '@/lib/api/errors'
import { firstParam } from '@/lib/search-params'

export const metadata: Metadata = { title: 'Dashboard' }

interface DashboardPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** A 401 means the session is no longer valid: clear it first, then log in and come back (005 R1). */
async function loadDashboard(fromUtc: string, toUtc: string): Promise<DashboardStats> {
  try {
    return await getDashboard(fromUtc, toUtc)
  } catch (error) {
    if (isApiError(error) && error.status === 401) redirect(`/auth/session-ended?returnUrl=${encodeURIComponent('/admin')}`)
    throw error
  }
}

/**
 * The dashboard (spec US1, FR-008–FR-010) for a Cairo date range kept in the address. The admin
 * layout already allows admins only. An invalid range is explained and never requested.
 */
export default async function AdminDashboardPage({ searchParams }: Readonly<DashboardPageProps>) {
  const params = await searchParams
  const range = parseDashboardRange({ from: firstParam(params.from), to: firstParam(params.to) })
  const stats = range.ok ? await loadDashboard(range.utc.from, range.utc.to) : null

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <DateRangeForm
        action="/admin"
        from={range.range.from}
        to={range.range.to}
        error={range.ok ? undefined : { field: range.field, message: range.message }}
      />
      {range.ok ? null : <Notice kind="alert">{range.message}</Notice>}
      {stats && (
        <>
          <StatsCards stats={stats} />
          <div className="grid gap-6 lg:grid-cols-2">
            <BestSellers items={stats.bestSellers} />
            <LowStockList items={stats.lowStockVariants} />
          </div>
        </>
      )}
    </section>
  )
}
