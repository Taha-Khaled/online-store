'use client'

import Link from 'next/link'
import { useI18n } from '@/i18n/client'
import type { DashboardStats } from '@/lib/api/admin/types'
import type { OrderStatus } from '@/lib/api/types'
import { orderStatusLabel } from '@/lib/orders/status'

const STATUSES: readonly { key: keyof DashboardStats['ordersByStatus']; status: OrderStatus }[] = [
  { key: 'pending', status: 'Pending' },
  { key: 'confirmed', status: 'Confirmed' },
  { key: 'shipped', status: 'Shipped' },
  { key: 'delivered', status: 'Delivered' },
  { key: 'cancelled', status: 'Cancelled' },
]

/** Revenue (Delivered orders, the API's rule), total orders and all five status counts (FR-008). */
export function StatsCards({ stats }: Readonly<{ stats: DashboardStats }>) {
  const { t, format, plural, money, number } = useI18n()
  const m = t.admin.dashboard

  return (
    <section aria-label={m.figures} className="flex flex-col gap-4">
      <dl className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border p-4">
          <dt className="text-sm text-muted-foreground">{m.revenue}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{money(stats.totalRevenue)}</dd>
        </div>
        <div className="rounded-lg border p-4">
          <dt className="text-sm text-muted-foreground">{m.orders}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{number(stats.totalOrders)}</dd>
        </div>
      </dl>
      <ul aria-label={m.byStatus} className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STATUSES.map(({ key, status }) => {
          const label = orderStatusLabel(status, t.orders.status)
          const count = stats.ordersByStatus[key]
          return (
            <li key={key}>
              <Link
                href={`/admin/orders?status=${status}`}
                className="flex flex-col rounded-lg border p-3 hover:bg-muted"
                aria-label={format(m.statusCount, { status: label, count: plural(m.orderCount, count, { count: number(count) }) })}
              >
                <span className="text-sm text-muted-foreground">{label}</span>
                <span className="text-xl font-semibold tabular-nums">{number(count)}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
