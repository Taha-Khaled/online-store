import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { OrderDetails } from '@/components/orders/order-details'
import { Button } from '@/components/ui/button'
import { isApiError } from '@/lib/api/errors'
import { getOrder } from '@/lib/api/orders'
import type { OrderDetails as Order } from '@/lib/api/types'
import { getSession } from '@/lib/auth/session'
import { formatMoney } from '@/lib/format/money'
import { parseOrderId } from '@/lib/orders/order-id'
import { firstParam } from '@/lib/search-params'

export const metadata: Metadata = { title: 'Order details' }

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
function ThankYou({ order }: Readonly<{ order: Order }>) {
  return (
    <section role="status" className="flex flex-col gap-3 rounded-lg border bg-muted p-5">
      <p className="text-lg font-semibold">Thank you! Your order {order.orderNumber} has been placed.</p>
      <p className="text-sm">
        You&apos;ll pay {formatMoney(order.total)} in cash when it arrives.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/products">Keep shopping</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/account/orders">See all orders</Link>
        </Button>
      </div>
    </section>
  )
}

export default async function OrderPage({ params, searchParams }: Readonly<OrderPageProps>) {
  const [{ id }, query, session] = await Promise.all([params, searchParams, getSession()])
  const path = `/account/orders/${id}`
  if (!session) redirect(`/login?returnUrl=${encodeURIComponent(path)}`)

  const order = await loadOrder(id, path)
  const placed = firstParam(query.placed) === '1'

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 py-6">
      {placed && <ThankYou order={order} />}
      <OrderDetails order={order} />
      <Link href="/account/orders" className="text-sm underline underline-offset-4">
        All orders
      </Link>
    </section>
  )
}
