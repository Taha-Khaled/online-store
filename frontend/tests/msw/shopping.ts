import { http, HttpResponse } from 'msw'
import type { CartItem, MergeAdjustment, OrderDetails } from '@/lib/api/types'
import { cartItem, cartOf, fixtureVariant } from '../fixtures/cart'
import { orderDetails, summaryOf } from '../fixtures/orders'
import { api, apiError, count, hasBearer, unauthorized } from './common'

// A small fake of the 003 cart and order endpoints with per-test state (reset after each test in
// tests/setup.ts). It applies the API's rules closely enough for the frontend's tests; tests that
// need a specific error override a route with `server.use(...)`.

const MAX_PER_VARIANT = 5
const MAX_LINES = 30

interface ShoppingState {
  cart: CartItem[]
  orders: OrderDetails[]
}

const state: ShoppingState = { cart: [], orders: [] }

export function setServerCart(items: CartItem[]) {
  state.cart = [...items]
}

export function serverCart(): CartItem[] {
  return state.cart
}

/** Orders, oldest first (the list endpoint returns them newest first). */
export function setServerOrders(orders: OrderDetails[]) {
  state.orders = [...orders]
}

export function serverOrders(): OrderDetails[] {
  return state.orders
}

export function resetShoppingState() {
  state.cart = []
  state.orders = []
}

const currentCart = () => HttpResponse.json(cartOf(state.cart))

function findLine(itemId: number) {
  return state.cart.find((line) => line.itemId === itemId)
}

function setLine(variantId: number, quantity: number) {
  const line = cartItem(variantId, quantity)
  const index = state.cart.findIndex((l) => l.variantId === variantId)
  if (index === -1) state.cart.push(line)
  else state.cart[index] = { ...line, itemId: state.cart[index].itemId }
}

function insufficientStock(variantId: number, maxQuantity: number) {
  return apiError(409, 'insufficientStock', 'Not enough stock.', undefined, { variantId, maxQuantity })
}

function addItem(variantId: number, quantity: number) {
  const variant = fixtureVariant(variantId)
  if (!variant) return apiError(404, 'variantNotFound', 'Variant not found.')
  const existing = state.cart.find((l) => l.variantId === variantId)
  if (!existing && state.cart.length >= MAX_LINES) return apiError(409, 'cartFull', 'Cart is full.')
  const next = (existing?.quantity ?? 0) + quantity
  if (next > MAX_PER_VARIANT) return apiError(400, 'maxQuantityExceeded', 'At most 5 per item.')
  if (next > variant.maxQuantity) return insufficientStock(variantId, variant.maxQuantity)
  setLine(variantId, next)
  return currentCart()
}

function mergeEntry(variantId: number, requested: number): MergeAdjustment | null {
  const variant = fixtureVariant(variantId)
  const skipped = (reason: MergeAdjustment['reason']) => ({ variantId, reason, requestedQuantity: requested, quantity: 0 })
  if (!variant) return skipped('variantNotFound')
  if (variant.maxQuantity === 0) return skipped('outOfStock')
  const existing = state.cart.find((l) => l.variantId === variantId)
  if (!existing && state.cart.length >= MAX_LINES) return skipped('cartFull')
  const wanted = Math.max(existing?.quantity ?? 0, requested)
  const quantity = Math.min(wanted, variant.maxQuantity, MAX_PER_VARIANT)
  setLine(variantId, quantity)
  return quantity < wanted ? { variantId, reason: 'quantityReduced', requestedQuantity: requested, quantity } : null
}

function placeOrder(body: Record<string, unknown>) {
  if (state.cart.length === 0) return apiError(400, 'cartEmpty', 'The cart is empty.')
  const changed = state.cart.filter((l) => l.status !== 'available')
  if (changed.length > 0) {
    const items = changed.map((l) => ({ itemId: l.itemId, variantId: l.variantId, status: l.status, maxQuantity: l.maxQuantity }))
    return apiError(409, 'cartChanged', 'Some items in your cart changed.', undefined, { items })
  }
  const cart = cartOf(state.cart)
  const id = 1000 + state.orders.length + 1
  const order = orderDetails({
    id,
    orderNumber: `ORD-${id}`,
    shippingName: String(body.shippingName),
    shippingPhone: String(body.shippingPhone),
    city: String(body.city),
    addressLine: String(body.addressLine),
    notes: typeof body.notes === 'string' ? body.notes : null,
    items: state.cart.map((l) => ({
      productVariantId: l.variantId,
      productName: l.productName,
      colorName: l.colorName,
      sizeName: l.sizeName,
      unitPrice: l.unitPrice,
      quantity: l.quantity,
      lineTotal: l.lineTotal,
    })),
    subtotal: cart.subtotal,
    shippingFee: cart.shippingFee,
    total: cart.total,
  })
  state.orders.push(order)
  state.cart = []
  return HttpResponse.json(order, { status: 201 })
}

function findOrder(id: unknown) {
  return state.orders.find((o) => o.id === Number(id))
}

const orderNotFound = () => apiError(404, 'orderNotFound', 'Order not found.')

export const shoppingHandlers = [
  http.get(api('/api/cart'), ({ request }) => {
    count('GET /api/cart')
    return hasBearer(request) ? currentCart() : unauthorized()
  }),

  http.post(api('/api/cart/items'), async ({ request }) => {
    count('POST /api/cart/items')
    if (!hasBearer(request)) return unauthorized()
    const body = (await request.json()) as { variantId: number; quantity: number }
    return addItem(body.variantId, body.quantity)
  }),

  http.put(api('/api/cart/items/:itemId'), async ({ request, params }) => {
    count('PUT /api/cart/items/:itemId')
    if (!hasBearer(request)) return unauthorized()
    const line = findLine(Number(params.itemId))
    if (!line) return apiError(404, 'cartItemNotFound', 'Cart item not found.')
    const { quantity } = (await request.json()) as { quantity: number }
    if (quantity > line.maxQuantity) return insufficientStock(line.variantId, line.maxQuantity)
    setLine(line.variantId, quantity)
    return currentCart()
  }),

  http.delete(api('/api/cart/items/:itemId'), ({ request, params }) => {
    count('DELETE /api/cart/items/:itemId')
    if (!hasBearer(request)) return unauthorized()
    if (!findLine(Number(params.itemId))) return apiError(404, 'cartItemNotFound', 'Cart item not found.')
    state.cart = state.cart.filter((l) => l.itemId !== Number(params.itemId))
    return currentCart()
  }),

  http.delete(api('/api/cart'), ({ request }) => {
    count('DELETE /api/cart')
    if (!hasBearer(request)) return unauthorized()
    state.cart = []
    return new HttpResponse(null, { status: 204 })
  }),

  http.post(api('/api/cart/merge'), async ({ request }) => {
    count('POST /api/cart/merge')
    if (!hasBearer(request)) return unauthorized()
    const { items } = (await request.json()) as { items: { variantId: number; quantity: number }[] }
    const adjustments = items.map((e) => mergeEntry(e.variantId, e.quantity)).filter((a) => a !== null)
    return HttpResponse.json({ cart: cartOf(state.cart), adjustments })
  }),

  http.post(api('/api/orders'), async ({ request }) => {
    count('POST /api/orders')
    if (!hasBearer(request)) return unauthorized()
    return placeOrder((await request.json()) as Record<string, unknown>)
  }),

  http.get(api('/api/orders'), ({ request }) => {
    count('GET /api/orders')
    if (!hasBearer(request)) return unauthorized()
    const url = new URL(request.url)
    const page = Number(url.searchParams.get('page') ?? 1)
    const pageSize = Number(url.searchParams.get('pageSize') ?? 10)
    const newestFirst = [...state.orders].reverse().map(summaryOf)
    return HttpResponse.json({
      items: newestFirst.slice((page - 1) * pageSize, page * pageSize),
      page,
      pageSize,
      totalCount: newestFirst.length,
      totalPages: Math.ceil(newestFirst.length / pageSize),
    })
  }),

  http.get(api('/api/orders/:id'), ({ request, params }) => {
    count('GET /api/orders/:id')
    if (!hasBearer(request)) return unauthorized()
    const order = findOrder(params.id)
    return order ? HttpResponse.json(order) : orderNotFound()
  }),

  http.post(api('/api/orders/:id/cancel'), ({ request, params }) => {
    count('POST /api/orders/:id/cancel')
    if (!hasBearer(request)) return unauthorized()
    const order = findOrder(params.id)
    if (!order) return orderNotFound()
    if (order.status !== 'Pending') return apiError(409, 'orderCannotBeCancelled', 'The order cannot be cancelled.')
    Object.assign(order, { status: 'Cancelled', canCancel: false, updatedAt: '2026-11-30T12:00:00Z' })
    return HttpResponse.json(order)
  }),
]
