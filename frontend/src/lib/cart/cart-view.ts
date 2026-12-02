import type { Cart, CartLineStatus } from '@/lib/api/types'
import { imageSrc } from '@/lib/images'

// The one shape both carts render with (specs/006-frontend-shopping/data-model.md "View models";
// research R3). Pure, so the guest cart (client) and the server cart (server) share it.

export interface CartLineView {
  /** `item-<itemId>` for server lines, `variant-<variantId>` for guest lines. */
  key: string
  /** Null for guest lines. */
  itemId: number | null
  variantId: number
  slug: string | null
  /** Null only for an unavailable guest line whose product could not be found. */
  productName: string | null
  colorName: string | null
  sizeName: string | null
  unitPrice: number | null
  lineTotal: number | null
  /** Absolute URL or the placeholder. */
  imageSrc: string
  quantity: number
  maxQuantity: number
  status: CartLineStatus
}

export interface CartShipping {
  fee: number
  total: number
  canCheckout: boolean
}

export interface CartView {
  lines: CartLineView[]
  /** Units in the cart (Σ quantity), shown in the header — not the API's line count. */
  unitCount: number
  /** Available lines only. */
  subtotal: number
  /** Null for the guest cart: shipping is added at checkout. */
  shipping: CartShipping | null
}

export function unitCount(lines: readonly { quantity: number }[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0)
}

export const EMPTY_GUEST_CART: CartView = { lines: [], unitCount: 0, subtotal: 0, shipping: null }

/** The customer's server cart as a view; prices and totals are the API's. */
export function fromServerCart(cart: Cart, imagesBaseUrl: string): CartView {
  return {
    lines: cart.items.map((item) => ({
      key: `item-${item.itemId}`,
      itemId: item.itemId,
      variantId: item.variantId,
      slug: item.slug,
      productName: item.productName,
      colorName: item.colorName,
      sizeName: item.sizeName,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
      imageSrc: imageSrc(item.imageUrl, imagesBaseUrl),
      quantity: item.quantity,
      maxQuantity: item.maxQuantity,
      status: item.status,
    })),
    unitCount: unitCount(cart.items),
    subtotal: cart.subtotal,
    shipping: { fee: cart.shippingFee, total: cart.total, canCheckout: cart.canCheckout },
  }
}
