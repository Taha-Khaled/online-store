'use client'

import Link from 'next/link'
import { StackedCell, StackedRow, StackedTable } from '@/components/admin/stacked-table'
import { OrderStatusBadge } from '@/components/orders/order-status-badge'
import { useI18n } from '@/i18n/client'
import type { AdminOrderSummary } from '@/lib/api/admin/types'

function OrderRow({ order }: Readonly<{ order: AdminOrderSummary }>) {
  const { t, date, money, number } = useI18n()
  const m = t.admin.orders.columns
  return (
    <StackedRow>
      <StackedCell label={m.order}>
        <Link href={`/admin/orders/${order.id}`} className="font-medium hover:underline">
          <bdi>{order.orderNumber}</bdi>
        </Link>
      </StackedCell>
      <StackedCell label={m.placed}>
        <time dateTime={order.createdAt}>{date(order.createdAt)}</time>
      </StackedCell>
      <StackedCell label={m.customer}>
        <span className="flex flex-col">
          <bdi>{order.customerName}</bdi>
          <bdi className="text-sm text-muted-foreground">{order.customerEmail}</bdi>
        </span>
      </StackedCell>
      <StackedCell label={m.status}>
        <OrderStatusBadge status={order.status} />
      </StackedCell>
      <StackedCell label={m.items}>
        <span className="tabular-nums">{number(order.itemCount)}</span>
      </StackedCell>
      <StackedCell label={m.total}>
        <span className="tabular-nums">{money(order.total)}</span>
      </StackedCell>
    </StackedRow>
  )
}

/** The admin order list, newest first as the API returns it (spec US5). */
export function OrderTable({ orders }: Readonly<{ orders: AdminOrderSummary[] }>) {
  const m = useI18n().t.admin.orders
  const columns = [m.columns.order, m.columns.placed, m.columns.customer, m.columns.status, m.columns.items, m.columns.total]
  return (
    <StackedTable label={m.title} columns={columns}>
      {orders.map((order) => (
        <OrderRow key={order.id} order={order} />
      ))}
    </StackedTable>
  )
}
