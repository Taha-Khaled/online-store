'use client'

import { Minus, Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import type { ProductDetails } from '@/lib/api/types'
import {
  availableSizes,
  findVariant,
  initialSelection,
  isSizeAvailable,
  maxQuantity,
  selectColor,
  selectSize,
  setQuantity,
} from '@/lib/catalog/variant-selection'
import { cn } from '@/lib/utils'
import { AddToCart, type CartMode } from './add-to-cart'
import { ProductGallery } from './product-gallery'

interface ProductViewProps {
  /** Product details with absolute image URLs (resolved on the server). */
  product: ProductDetails
  /** Server-rendered name, price and description, shown above the pickers. */
  children?: ReactNode
  /** Which cart "Add to cart" uses; no button when omitted (006). */
  cartMode?: CartMode
}

const choiceClass =
  'flex min-w-11 cursor-pointer items-center justify-center rounded-md border px-3 py-2 text-sm ' +
  'has-checked:border-foreground has-checked:bg-foreground has-checked:text-background ' +
  'has-disabled:cursor-not-allowed has-disabled:text-muted-foreground has-disabled:line-through has-disabled:opacity-60 ' +
  'has-focus-visible:ring-2 has-focus-visible:ring-ring'

export function ProductView({ product, children, cartMode = 'none' }: Readonly<ProductViewProps>) {
  const { product: m } = useT()
  const [selection, setSelection] = useState(() => initialSelection(product))
  const color = product.colors.find((c) => c.id === selection.colorId)
  const max = maxQuantity(product, selection)
  const colorSoldOut = availableSizes(product, selection.colorId).length === 0
  const variant = selection.sizeId === null ? undefined : findVariant(product, selection.colorId, selection.sizeId)
  const cartVariant = variant?.inStock ? { id: variant.id, maxQuantity: variant.maxQuantity } : null

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <ProductGallery
        key={color?.name}
        productName={product.name}
        colorName={color?.name ?? ''}
        images={color?.images ?? []}
      />

      <div className="flex flex-col gap-6">
        {children}

        {product.colors.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">
              {m.color} <bdi className="font-normal">{color?.name}</bdi>
            </legend>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((option) => (
                <label key={option.id} className={cn(choiceClass, 'gap-2')}>
                  <input
                    type="radio"
                    name="color"
                    value={option.id}
                    checked={option.id === selection.colorId}
                    onChange={() => setSelection(selectColor(product, selection, option.id))}
                    className="sr-only"
                  />
                  <span aria-hidden="true" className="size-4 rounded-full border" style={{ backgroundColor: option.hexCode }} />
                  <bdi>{option.name}</bdi>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{m.size}</legend>
          <div className="flex flex-wrap gap-2">
            {product.sizes.map((option) => {
              const available = isSizeAvailable(product, selection.colorId, option.id)
              return (
                <label key={option.id} className={choiceClass}>
                  <input
                    type="radio"
                    name="size"
                    value={option.id}
                    checked={option.id === selection.sizeId}
                    disabled={!available}
                    onChange={() => setSelection(selectSize(product, selection, option.id))}
                    className="sr-only"
                  />
                  <bdi>{option.name}</bdi>
                  {!available && <span className="sr-only"> {m.sizeOutOfStock}</span>}
                </label>
              )
            })}
          </div>
          {colorSoldOut && (
            <p role="status" className="mt-2 text-sm text-destructive">
              {m.colorSoldOut}
            </p>
          )}
        </fieldset>

        <div className="flex flex-col gap-2">
          <span id="quantity-label" className="text-sm font-semibold">
            {m.quantity}
          </span>
          <div className="flex items-center gap-3" role="group" aria-labelledby="quantity-label">
            <Button
              variant="outline"
              size="icon"
              aria-label={m.decrease}
              disabled={selection.quantity <= 1}
              onClick={() => setSelection(setQuantity(product, selection, selection.quantity - 1))}
            >
              <Minus aria-hidden="true" />
            </Button>
            <output aria-live="polite" aria-label={m.quantity} className="min-w-6 text-center tabular-nums">
              {selection.quantity}
            </output>
            <Button
              variant="outline"
              size="icon"
              aria-label={m.increase}
              disabled={selection.quantity >= max}
              onClick={() => setSelection(setQuantity(product, selection, selection.quantity + 1))}
            >
              <Plus aria-hidden="true" />
            </Button>
          </div>
          {selection.sizeId === null && !colorSoldOut && (
            <p className="text-sm text-muted-foreground">{m.chooseSizeForQuantity}</p>
          )}
          {selection.sizeId !== null && max === 1 && <p className="text-sm text-muted-foreground">{m.onlyOneLeft}</p>}
        </div>

        {/* A new variant starts without the previous variant's message. */}
        <AddToCart
          key={cartVariant?.id ?? 'none'}
          mode={cartMode}
          slug={product.slug}
          variant={cartVariant}
          quantity={selection.quantity}
        />
      </div>
    </div>
  )
}
