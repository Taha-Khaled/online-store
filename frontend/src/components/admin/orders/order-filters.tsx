'use client'

import Link from 'next/link'
import { NativeSelect } from '@/components/admin/native-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useT } from '@/i18n/client'
import { type AdminOrderListQuery, ORDER_STATUSES } from '@/lib/admin/orders/list-query'
import { orderStatusLabel } from '@/lib/orders/status'

/**
 * The order list's filters as a plain GET form (research R11): submitting starts again at page 1.
 * The dates are Cairo calendar days; the server turns them into the API's UTC range.
 */
export function OrderFilters({ query }: Readonly<{ query: AdminOrderListQuery }>) {
  const t = useT()
  const m = t.admin.orders.filters
  return (
    <form action="/admin/orders" method="get" aria-label={m.label} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="flex flex-col gap-1.5 lg:col-span-2">
        <Label htmlFor="filter-search">{m.search}</Label>
        <Input id="filter-search" name="search" type="search" maxLength={100} defaultValue={query.search} placeholder={m.searchPlaceholder} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-status">{m.status}</Label>
        <NativeSelect id="filter-status" name="status" defaultValue={query.status ?? ''}>
          <option value="">{m.anyStatus}</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {orderStatusLabel(status, t.orders.status)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-from">{m.from}</Label>
        <Input id="filter-from" name="from" type="date" defaultValue={query.from} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-to">{m.to}</Label>
        <Input id="filter-to" name="to" type="date" defaultValue={query.to} />
      </div>
      <div className="flex items-end gap-2">
        <Button type="submit">{m.apply}</Button>
        <Button asChild variant="ghost">
          <Link href="/admin/orders">{m.clear}</Link>
        </Button>
      </div>
    </form>
  )
}
