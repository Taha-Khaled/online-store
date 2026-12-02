import type { OrderDetails, OrderSummary } from '@/lib/api/types'
import { RIBBED_TOP_WHITE_S, SHIPPING_FEE } from './cart'

/** An order as `GET /api/orders/{id}` returns it; by default Pending with Basic Ribbed Top White/S ×2. */
export function orderDetails(overrides: Partial<OrderDetails> = {}): OrderDetails {
  return {
    id: 9,
    orderNumber: 'ORD-0009',
    status: 'Pending',
    createdAt: '2026-11-30T10:15:00Z',
    updatedAt: '2026-11-30T10:15:00Z',
    shippingName: 'Demo Customer',
    shippingPhone: '+201000000002',
    city: 'Cairo',
    addressLine: '12 Tahrir Street, Downtown',
    notes: 'Call before delivery',
    items: [
      {
        productVariantId: RIBBED_TOP_WHITE_S,
        productName: 'Basic Ribbed Top',
        colorName: 'White',
        sizeName: 'S',
        unitPrice: 300,
        quantity: 2,
        lineTotal: 600,
      },
    ],
    subtotal: 600,
    shippingFee: SHIPPING_FEE,
    total: 600 + SHIPPING_FEE,
    canCancel: true,
    ...overrides,
  }
}

export const pendingOrder = orderDetails()

/** The seed's ORD-0006: Confirmed, so the customer cannot cancel it. */
export const confirmedOrder = orderDetails({
  id: 6,
  orderNumber: 'ORD-0006',
  status: 'Confirmed',
  createdAt: '2026-11-20T08:00:00Z',
  updatedAt: '2026-11-21T09:30:00Z',
  notes: null,
  canCancel: false,
})

export function summaryOf(order: OrderDetails): OrderSummary {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    itemCount: order.items.length,
    total: order.total,
    createdAt: order.createdAt,
  }
}
