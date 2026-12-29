import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { OrderDetails } from '@/components/orders/order-details'
import { Button } from '@/components/ui/button'
import type { Dictionary } from '@/i18n/dictionaries/en'
import { interpolateNodes } from '@/i18n/format'
import { getI18n } from '@/i18n/server'
import { isApiError } from '@/lib/api/errors'
import { getOrder } from '@/lib/api/orders'
import type { OrderDetails as Order } from '@/lib/api/types'
import { getSession } from '@/lib/auth/session'
import { parseOrderId } from '@/lib/orders/order-id'
import { firstParam } from '@/lib/search-params'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.orders.detailsTitle }
}

interface OrderPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** The order, or the 404 page for a malformed, unknown or another customer's id (spec FR-030). */
async function loadOrder(rawId: string, path: string): Promise<Order> {
  const id = parseOrderId(rawId)
  if (id === null) notFound()
  let order: Order | null
  try {
    order = await getOrder(id)
  } catch (error) {
    if (isApiError(error) && error.status === 401) redirect(`/auth/session-ended?returnUrl=${encodeURIComponent(path)}`)
    throw error
  }
  if (!order) notFound()
  return order
}

/** Shown right after checkout (`?placed=1`, spec FR-028). */
function ThankYou({ order, m, total }: Readonly<{ order: Order; m: Dictionary['orders']; total: string }>) {
  return (
    <section role="status" className="flex flex-col gap-3 rounded-lg border bg-muted p-5">
      <p className="text-lg font-semibold">{interpolateNodes(m.thankYou, { number: <bdi>{order.orderNumber}</bdi> })}</p>
      <p className="text-sm">{interpolateNodes(m.payOnArrival, { total: <bdi>{total}</bdi> })}</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/products">{m.keepShopping}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/account/orders">{m.seeAll}</Link>
        </Button>
      </div>
    </section>
  )
}

export default async function OrderPage({ params, searchParams }: Readonly<OrderPageProps>) {
  const [{ id }, query, session] = await Promise.all([params, searchParams, getSession()])
  const path = `/account/orders/${id}`
  if (!session) redirect(`/login?returnUrl=${encodeURIComponent(path)}`)

  const [order, { t, money }] = await Promise.all([loadOrder(id, path), getI18n()])
  const placed = firstParam(query.placed) === '1'

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 py-6">
      {placed && <ThankYou order={order} m={t.orders} total={money(order.total)} />}
      <OrderDetails order={order} />
      <Link href="/account/orders" className="text-sm underline underline-offset-4">
        {t.orders.allOrders}
      </Link>
    </section>
  )
}
