import type { CartLineStatus } from '@/lib/api/types'

// One status rule for guest and server cart lines, mirroring the API's cart (003 FR-003;
// specs/006-frontend-shopping/research.md R2). Pure.

export interface LineStatusInput {
  /** The product exists and is active. */
  productFound: boolean
  /** The variant belongs to that product. */
  variantFound: boolean
  /** min(stock, 5). */
  maxQuantity: number
  quantity: number
}

export function lineStatus({ productFound, variantFound, maxQuantity, quantity }: LineStatusInput): CartLineStatus {
  if (!productFound || !variantFound) return 'unavailable'
  if (maxQuantity <= 0) return 'outOfStock'
  if (quantity > maxQuantity) return 'quantityReduced'
  return 'available'
}

/** Only available lines count in the subtotal and can be checked out. */
export function isBuyable(status: CartLineStatus): boolean {
  return status === 'available'
}
