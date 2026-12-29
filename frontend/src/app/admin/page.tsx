import type { Metadata } from 'next'
import { BestSellers } from '@/components/admin/dashboard/best-sellers'
import { LowStockList } from '@/components/admin/dashboard/low-stock-list'
import { StatsCards } from '@/components/admin/dashboard/stats-cards'
import { DateRangeForm } from '@/components/admin/date-range-form'
import { Notice } from '@/components/admin/notice'
import { getI18n } from '@/i18n/server'
import { parseDashboardRange } from '@/lib/admin/dashboard/range'
import { loadAdminPage } from '@/lib/admin/load'
import { getDashboard } from '@/lib/api/admin/dashboard'
import { firstParam } from '@/lib/search-params'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.admin.dashboard.title }
}

interface DashboardPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * The dashboard (spec US1, FR-008–FR-010) for a Cairo date range kept in the address. The admin
 * layout already allows admins only. An invalid range is explained and never requested.
 */
export default async function AdminDashboardPage({ searchParams }: Readonly<DashboardPageProps>) {
  const params = await searchParams
  const { t } = await getI18n()
  const range = parseDashboardRange({ from: firstParam(params.from), to: firstParam(params.to) }, undefined, t.admin.dateRange)
  const stats = range.ok ? await loadAdminPage('/admin', () => getDashboard(range.utc.from, range.utc.to)) : null

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t.admin.dashboard.title}</h1>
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
