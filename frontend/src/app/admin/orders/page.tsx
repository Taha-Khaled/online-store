import type { Metadata } from 'next'
import { Notice } from '@/components/admin/notice'
import { OrderFilters } from '@/components/admin/orders/order-filters'
import { OrderTable } from '@/components/admin/orders/order-table'
import { AdminPagination } from '@/components/admin/pagination'
import { interpolate } from '@/i18n/format'
import { getI18n } from '@/i18n/server'
import { loadAdminPage } from '@/lib/admin/load'
import { adminOrdersHref, parseAdminOrderQuery } from '@/lib/admin/orders/list-query'
import { getAdminOrders } from '@/lib/api/admin/orders'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.admin.orders.title }
}

interface OrdersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Every order, newest first, with status, search and Cairo date filters kept in the address
 * (spec US5). The admin layout already allows admins only.
 */
export default async function AdminOrdersPage({ searchParams }: Readonly<OrdersPageProps>) {
  const { t, plural, number } = await getI18n()
  const m = t.admin.orders
  const { query, api, rangeMessage } = parseAdminOrderQuery(await searchParams, t.admin.dateRange)
  const result = await loadAdminPage(adminOrdersHref(query), () => getAdminOrders(api))

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{m.title}</h1>
      <OrderFilters query={query} />
      <Notice kind="alert">{rangeMessage && interpolate(m.datesIgnored, { message: rangeMessage })}</Notice>
      <p className="text-sm text-muted-foreground" role="status">
        {plural(m.count, result.totalCount, { count: number(result.totalCount) })}
      </p>
      {result.items.length === 0 ? <p>{m.noMatch}</p> : <OrderTable orders={result.items} />}
      <AdminPagination page={result.page} totalPages={result.totalPages} hrefFor={(page) => adminOrdersHref({ ...query, page })} />
    </section>
  )
}
