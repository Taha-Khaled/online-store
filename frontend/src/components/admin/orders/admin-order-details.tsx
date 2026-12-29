'use client'

import { CartSummary } from '@/components/cart/cart-summary'
import { OrderStatusBadge } from '@/components/orders/order-status-badge'
import { useI18n } from '@/i18n/client'
import { interpolateNodes } from '@/i18n/format'
import type { AdminOrderDetails as Order } from '@/lib/api/admin/types'
import { StatusButtons } from './status-buttons'

/**
 * One order for the admin (spec US5): the customer, shipping details, the items as snapshotted at
 * checkout, totals in EGP, the status with the allowed next steps, and dates in Cairo time.
 */
export function AdminOrderDetails({ order }: Readonly<{ order: Order }>) {
  const { t, date, money, number } = useI18n()
  const m = t.admin.orders
  return (
    <article className="flex flex-col gap-6" aria-labelledby="order-heading">
      <header className="flex flex-wrap items-center gap-3">
        <h1 id="order-heading" className="text-2xl font-semibold">
          {interpolateNodes(m.order, { number: <bdi>{order.orderNumber}</bdi> })}
        </h1>
        <OrderStatusBadge status={order.status} />
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">{m.placed}</dt>
        <dd>
          <time dateTime={order.createdAt}>{date(order.createdAt)}</time>
        </dd>
        <dt className="text-muted-foreground">{m.lastUpdated}</dt>
        <dd>
          <time dateTime={order.updatedAt}>{date(order.updatedAt)}</time>
        </dd>
      </dl>

      <StatusButtons orderId={order.id} orderNumber={order.orderNumber} allowedNextStatuses={order.allowedNextStatuses} />

      <div className="grid gap-6 md:grid-cols-[1fr_20rem]">
        <section aria-labelledby="order-items" className="flex flex-col gap-3">
          <h2 id="order-items" className="text-lg font-semibold">
            {m.items}
          </h2>
          <ul className="flex flex-col">
            {order.items.map((item) => (
              <li key={item.productVariantId} className="flex justify-between gap-4 border-b py-3 last:border-b-0">
                <div className="flex flex-col gap-0.5">
                  <bdi className="font-medium">{item.productName}</bdi>
                  <bdi className="text-sm text-muted-foreground">
                    {item.colorName} / {item.sizeName}
                  </bdi>
                  <span className="text-sm">
                    {money(item.unitPrice)} × {number(item.quantity)}
                  </span>
                </div>
                <span className="font-semibold tabular-nums">{money(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-6">
          <CartSummary cart={{ subtotal: order.subtotal, shipping: { fee: order.shippingFee, total: order.total, canCheckout: false } }} />
          <section aria-labelledby="order-customer" className="flex flex-col gap-1 text-sm">
            <h2 id="order-customer" className="text-lg font-semibold">
              {m.customer}
            </h2>
            <p>
              <bdi>{order.customer.fullName}</bdi>
            </p>
            <p>
              <bdi>{order.customer.email}</bdi>
            </p>
            <p>
              <bdi>{order.customer.phone}</bdi>
            </p>
          </section>
          <section aria-labelledby="order-shipping" className="flex flex-col gap-1 text-sm">
            <h2 id="order-shipping" className="text-lg font-semibold">
              {m.shippingTo}
            </h2>
            <p>
              <bdi>{order.shippingName}</bdi>
            </p>
            <p>
              <bdi>{order.shippingPhone}</bdi>
            </p>
            <p>
              <bdi>{order.addressLine}</bdi>
            </p>
            <p>
              <bdi>{order.city}</bdi>
            </p>
            {order.notes && (
              <p className="mt-2">
                <span className="text-muted-foreground">{m.notes}</span>
                <bdi>{order.notes}</bdi>
              </p>
            )}
          </section>
        </div>
      </div>
    </article>
  )
}
