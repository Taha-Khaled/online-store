import type { ProductDetails, ProductVariant } from '@/lib/api/types'

// Color / size / quantity choice on the product page (data-model.md "Variant selection").
// Pure functions over the product details; the product view keeps the selection in state.

export interface VariantSelection {
  colorId: number | null
  sizeId: number | null
  quantity: number
}

type ProductVariants = Pick<ProductDetails, 'colors' | 'sizes' | 'variants'>

export function findVariant(product: ProductVariants, colorId: number | null, sizeId: number | null): ProductVariant | undefined {
  return product.variants.find((variant) => variant.colorId === colorId && variant.sizeId === sizeId)
}

/** A size can be chosen only when its variant in the color exists and is in stock. */
export function isSizeAvailable(product: ProductVariants, colorId: number | null, sizeId: number): boolean {
  return findVariant(product, colorId, sizeId)?.inStock ?? false
}

/** Ids of the sizes that can be chosen in a color, in the product's size order. */
export function availableSizes(product: ProductVariants, colorId: number | null): number[] {
  return product.sizes.filter((size) => isSizeAvailable(product, colorId, size.id)).map((size) => size.id)
}

/** The largest quantity allowed: the variant's `maxQuantity`, or 1 while no size is chosen. */
export function maxQuantity(product: ProductVariants, selection: VariantSelection): number {
  if (selection.sizeId === null) return 1
  return Math.max(1, findVariant(product, selection.colorId, selection.sizeId)?.maxQuantity ?? 1)
}

function clampQuantity(quantity: number, max: number): number {
  return Math.min(Math.max(1, Math.trunc(quantity) || 1), max)
}

/** Starts on the color of the first in-stock variant (else the first color), no size, quantity 1. */
export function initialSelection(product: ProductVariants): VariantSelection {
  const firstInStock = product.variants.find((variant) => variant.inStock)
  return {
    colorId: firstInStock?.colorId ?? product.colors[0]?.id ?? null,
    sizeId: null,
    quantity: 1,
  }
}

/** Keeps the size only if it is still in stock in the new color; lowers the quantity to the new maximum. */
export function selectColor(product: ProductVariants, selection: VariantSelection, colorId: number): VariantSelection {
  const sizeId =
    selection.sizeId !== null && isSizeAvailable(product, colorId, selection.sizeId) ? selection.sizeId : null
  const next = { colorId, sizeId, quantity: selection.quantity }
  return { ...next, quantity: clampQuantity(next.quantity, maxQuantity(product, next)) }
}

/** Out-of-stock sizes cannot be chosen (the selection is returned unchanged). */
export function selectSize(product: ProductVariants, selection: VariantSelection, sizeId: number): VariantSelection {
  if (!isSizeAvailable(product, selection.colorId, sizeId)) return selection
  const next = { ...selection, sizeId }
  return { ...next, quantity: clampQuantity(next.quantity, maxQuantity(product, next)) }
}

/** Quantity between 1 and the selection's maximum. */
export function setQuantity(product: ProductVariants, selection: VariantSelection, quantity: number): VariantSelection {
  return { ...selection, quantity: clampQuantity(quantity, maxQuantity(product, selection)) }
}
