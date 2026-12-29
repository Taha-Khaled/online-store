'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/client'
import { interpolate } from '@/i18n/format'
import type { OrderSummary } from '@/lib/api/types'
import { ordersPageHref } from '@/lib/orders/orders-page'
import { OrderStatusBadge } from './order-status-badge'

interface OrderListProps {
  /** Newest first, as the API returns them. */
  orders: readonly OrderSummary[]
  page: number
  totalPages: number
}

function OrdersPagination({ page, totalPages }: Readonly<{ page: number; totalPages: number }>) {
  const { t, number } = useI18n()
  if (totalPages <= 1) return null
  return (
    <nav aria-label={t.common.pagination} className="flex items-center justify-center gap-3">
      {page > 1 ? (
        <Button asChild variant="outline">
          <Link href={ordersPageHref(page - 1)}>
            <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
            {t.common.previous}
          </Link>
        </Button>
      ) : null}
      <p className="text-sm text-muted-foreground">
        {interpolate(t.common.pageOf, { page: number(page), total: number(totalPages) })}
      </p>
      {page < totalPages ? (
        <Button asChild variant="outline">
          <Link href={ordersPageHref(page + 1)}>
            {t.common.next}
            <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
          </Link>
        </Button>
      ) : null}
    </nav>
  )
}

/** The customer's orders (spec FR-029): number, date in Cairo time, status, items and total. */
export function OrderList({ orders, page, totalPages }: Readonly<OrderListProps>) {
  const { t, money, date, plural, number } = useI18n()
  return (
    <div className="flex flex-col gap-6">
      <ul aria-label={t.orders.list} className="flex flex-col divide-y rounded-lg border">
        {orders.map((order) => (
          <li key={order.id} className="grid gap-2 p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center sm:gap-6">
            <div className="flex flex-col">
              <Link href={`/account/orders/${order.id}`} className="font-medium hover:underline">
                <bdi>{order.orderNumber}</bdi>
              </Link>
              <span className="text-sm text-muted-foreground">{date(order.createdAt)}</span>
            </div>
            <OrderStatusBadge status={order.status} />
            <span className="text-sm">{plural(t.orders.itemCount, order.itemCount, { count: number(order.itemCount) })}</span>
            <span className="font-semibold tabular-nums">{money(order.total)}</span>
          </li>
        ))}
      </ul>
      <OrdersPagination page={page} totalPages={totalPages} />
    </div>
  )
}
