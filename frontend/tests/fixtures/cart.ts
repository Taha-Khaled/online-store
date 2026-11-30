import type { Cart, CartItem, CartLineStatus } from '@/lib/api/types'
import { productDetails, productSummaries } from './catalog'

// Cart fixtures built from the seed-like catalog fixture, so prices and limits match the 001 seed
// values used in the acceptance criteria (Basic Ribbed Top 300; Classic Cotton T-Shirt Black/M max 1,
// White/L max 0).

/** The API's shipping fee in the seed configuration (the frontend never uses this value itself). */
export const SHIPPING_FEE = 50

export interface FixtureVariant {
  slug: string
  productName: string
  price: number
  colorName: string
  sizeName: string
  imageUrl: string | null
  maxQuantity: number
}

const variants = new Map<number, FixtureVariant>()
for (const summary of productSummaries) {
  const product = productDetails(summary.slug)!
  for (const variant of product.variants) {
    const color = product.colors.find((c) => c.id === variant.colorId)!
    variants.set(variant.id, {
      slug: product.slug,
      productName: product.name,
      price: product.price,
      colorName: color.name,
      sizeName: product.sizes.find((s) => s.id === variant.sizeId)!.name,
      imageUrl: color.images[0]?.url ?? null,
      maxQuantity: variant.maxQuantity,
    })
  }
}

export function fixtureVariant(variantId: number): FixtureVariant | undefined {
  return variants.get(variantId)
}

export function variantIdOf(slug: string, colorName: string, sizeName: string): number {
  for (const [id, variant] of variants) {
    if (variant.slug === slug && variant.colorName === colorName && variant.sizeName === sizeName) return id
  }
  throw new Error(`No fixture variant ${slug} ${colorName}/${sizeName}`)
}

export const RIBBED_TOP_WHITE_S = variantIdOf('basic-ribbed-top', 'White', 'S')
export const TSHIRT_BLACK_M = variantIdOf('classic-cotton-t-shirt', 'Black', 'M')
export const TSHIRT_WHITE_L = variantIdOf('classic-cotton-t-shirt', 'White', 'L')

function statusOf(quantity: number, maxQuantity: number): CartLineStatus {
  if (maxQuantity === 0) return 'outOfStock'
  return quantity > maxQuantity ? 'quantityReduced' : 'available'
}

/** A server cart line for a fixture variant, with the API's status rules (003 FR-003). */
export function cartItem(variantId: number, quantity: number, overrides: Partial<CartItem> = {}): CartItem {
  const variant = fixtureVariant(variantId)
  if (!variant) throw new Error(`No fixture variant ${variantId}`)
  return {
    itemId: variantId + 10_000,
    variantId,
    productName: variant.productName,
    slug: variant.slug,
    colorName: variant.colorName,
    sizeName: variant.sizeName,
    unitPrice: variant.price,
    lineTotal: variant.price * quantity,
    imageUrl: variant.imageUrl,
    quantity,
    maxQuantity: variant.maxQuantity,
    status: statusOf(quantity, variant.maxQuantity),
    ...overrides,
  }
}

/** A cart with the API's totals: subtotal of available lines, shipping only when it is above 0. */
export function cartOf(items: CartItem[]): Cart {
  const subtotal = items.filter((i) => i.status === 'available').reduce((sum, i) => sum + i.lineTotal, 0)
  const shippingFee = subtotal > 0 ? SHIPPING_FEE : 0
  return {
    items,
    itemCount: items.length,
    subtotal,
    shippingFee,
    total: subtotal + shippingFee,
    canCheckout: items.length > 0 && items.every((i) => i.status === 'available'),
  }
}

export const emptyCart: Cart = cartOf([])
