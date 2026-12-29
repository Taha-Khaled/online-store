'use client'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/i18n/client'
import type { OrderStatus } from '@/lib/api/types'
import { orderStatusLabel, orderStatusVariant } from '@/lib/orders/status'

export function OrderStatusBadge({ status }: Readonly<{ status: OrderStatus }>) {
  const { orders } = useT()
  return <Badge variant={orderStatusVariant(status)}>{orderStatusLabel(status, orders.status)}</Badge>
}
