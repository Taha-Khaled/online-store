'use server'

import { getProduct } from '@/lib/api/catalog'
import { isApiError } from '@/lib/api/errors'
import type { ProductDetails } from '@/lib/api/types'
import { getConfig } from '@/lib/config'
import { imageSrc } from '@/lib/images'
import { type CartLineView, type CartView, unitCount } from './cart-view'
import { type GuestLine, guestLinesSchema } from './guest-lines'
import { isBuyable, lineStatus } from './line-status'

// Shows the visitor's cart (specs/006-frontend-shopping/contracts/server-actions.md "Guest cart";
// research R2). The browser may not call the API, and the API has no "variants by id" endpoint, so
// the store's server loads each product's public details and resolves the lines. Nothing sent by the
// browser is trusted beyond ids and quantities.

export type GuestCartResult = { ok: true; cart: CartView } | { ok: false }

/** One request per distinct product; null for an unknown or inactive one. */
async function loadProducts(lines: readonly GuestLine[]): Promise<Map<string, ProductDetails | null>> {
  const slugs = [...new Set(lines.map((line) => line.slug))]
  const products = await Promise.all(slugs.map((slug) => getProduct(slug)))
  return new Map(slugs.map((slug, i) => [slug, products[i]]))
}

/** The color's main image, else its first, else the placeholder. */
function colorImage(product: ProductDetails, colorId: number, imagesBaseUrl: string): string {
  const images = product.colors.find((color) => color.id === colorId)?.images ?? []
  const image = images.find((i) => i.isMain) ?? images[0]
  return imageSrc(image?.url, imagesBaseUrl)
}

function unavailableLine(line: GuestLine, product: ProductDetails | null, imagesBaseUrl: string): CartLineView {
  return {
    key: `variant-${line.variantId}`,
    itemId: null,
    variantId: line.variantId,
    slug: product?.slug ?? null,
    productName: product?.name ?? null,
    colorName: null,
    sizeName: null,
    unitPrice: null,
    lineTotal: null,
    imageSrc: imageSrc(null, imagesBaseUrl),
    quantity: line.quantity,
    maxQuantity: 0,
    status: 'unavailable',
  }
}

function resolveLine(line: GuestLine, product: ProductDetails | null, imagesBaseUrl: string): CartLineView {
  const variant = product?.variants.find((v) => v.id === line.variantId)
  if (!product || !variant) return unavailableLine(line, product, imagesBaseUrl)

  return {
    key: `variant-${line.variantId}`,
    itemId: null,
    variantId: line.variantId,
    slug: product.slug,
    productName: product.name,
    colorName: product.colors.find((c) => c.id === variant.colorId)?.name ?? null,
    sizeName: product.sizes.find((s) => s.id === variant.sizeId)?.name ?? null,
    unitPrice: product.price,
    lineTotal: product.price * line.quantity,
    imageSrc: colorImage(product, variant.colorId, imagesBaseUrl),
    quantity: line.quantity,
    maxQuantity: variant.maxQuantity,
    status: lineStatus({ productFound: true, variantFound: true, maxQuantity: variant.maxQuantity, quantity: line.quantity }),
  }
}

function subtotalOf(lines: readonly CartLineView[]): number {
  return lines.filter((line) => isBuyable(line.status)).reduce((sum, line) => sum + (line.lineTotal ?? 0), 0)
}

/** Resolves the guest lines to current names, prices, images and statuses; shipping comes at checkout. */
export async function resolveGuestCartAction(input: unknown): Promise<GuestCartResult> {
  const parsed = guestLinesSchema.safeParse(input)
  if (!parsed.success) return { ok: false }
  const guestLines = parsed.data

  let products: Map<string, ProductDetails | null>
  try {
    products = await loadProducts(guestLines)
  } catch (error) {
    if (isApiError(error)) return { ok: false }
    throw error
  }

  const { imagesBaseUrl } = getConfig()
  const lines = guestLines.map((line) => resolveLine(line, products.get(line.slug) ?? null, imagesBaseUrl))
  return { ok: true, cart: { lines, unitCount: unitCount(guestLines), subtotal: subtotalOf(lines), shipping: null } }
}
