import { Badge } from '@/components/ui/badge'
import type { OrderStatus } from '@/lib/api/types'
import { orderStatusLabel, orderStatusVariant } from '@/lib/orders/status'

export function OrderStatusBadge({ status }: Readonly<{ status: OrderStatus }>) {
  return <Badge variant={orderStatusVariant(status)}>{orderStatusLabel(status)}</Badge>
}
