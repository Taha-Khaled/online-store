import Link from 'next/link'
import { StackedCell, StackedRow, StackedTable } from '@/components/admin/stacked-table'
import { OrderStatusBadge } from '@/components/orders/order-status-badge'
import type { AdminOrderSummary } from '@/lib/api/admin/types'
import { formatCairoDate } from '@/lib/format/date'
import { formatMoney } from '@/lib/format/money'

const COLUMNS = ['Order', 'Placed', 'Customer', 'Status', 'Items', 'Total'] as const

function OrderRow({ order }: Readonly<{ order: AdminOrderSummary }>) {
  return (
    <StackedRow>
      <StackedCell label="Order">
        <Link href={`/admin/orders/${order.id}`} className="font-medium hover:underline">
          {order.orderNumber}
        </Link>
      </StackedCell>
      <StackedCell label="Placed">
        <time dateTime={order.createdAt}>{formatCairoDate(order.createdAt)}</time>
      </StackedCell>
      <StackedCell label="Customer">
        <span className="flex flex-col">
          <span>{order.customerName}</span>
          <span className="text-sm text-muted-foreground">{order.customerEmail}</span>
        </span>
      </StackedCell>
      <StackedCell label="Status">
        <OrderStatusBadge status={order.status} />
      </StackedCell>
      <StackedCell label="Items">
        <span className="tabular-nums">{order.itemCount}</span>
      </StackedCell>
      <StackedCell label="Total">
        <span className="tabular-nums">{formatMoney(order.total)}</span>
      </StackedCell>
    </StackedRow>
  )
}

/** The admin order list, newest first as the API returns it (spec US5). */
export function OrderTable({ orders }: Readonly<{ orders: AdminOrderSummary[] }>) {
  return (
    <StackedTable label="Orders" columns={COLUMNS}>
      {orders.map((order) => (
        <OrderRow key={order.id} order={order} />
      ))}
    </StackedTable>
  )
}
