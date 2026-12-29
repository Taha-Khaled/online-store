'use client'

import { useState } from 'react'
import { Notice } from '@/components/admin/notice'
import { StackedCell, StackedRow, StackedTable } from '@/components/admin/stacked-table'
import { useT } from '@/i18n/client'
import type { AdminVariant, Lookups } from '@/lib/api/admin/types'
import { AddVariantForm } from './add-variant-form'
import { DeleteVariantButton } from './delete-variant-button'
import { StockEditor } from './stock-editor'

export interface PanelMessage {
  kind: 'status' | 'alert'
  text: string
}

interface VariantsTableProps {
  productId: number
  variants: AdminVariant[]
  colors: Lookups['colors']
  sizes: Lookups['sizes']
}

/**
 * The product's variants with their exact stock, the add form and one message area (spec FR-018 –
 * FR-020). The message lives here so it stays after the page refreshes and a deleted row is gone.
 * A stock editor restarts from the server's values whenever its version changes.
 */
export function VariantsTable({ productId, variants, colors, sizes }: Readonly<VariantsTableProps>) {
  const [message, setMessage] = useState<PanelMessage | null>(null)
  const saved = (text: string) => setMessage({ kind: 'status', text })
  const m = useT().admin.variants
  const c = m.columns

  return (
    <section aria-labelledby="product-variants" className="flex flex-col gap-4">
      <h2 id="product-variants" className="text-lg font-semibold">
        {m.title}
      </h2>
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      {variants.length === 0 ? (
        <p className="text-sm text-muted-foreground">{m.none}</p>
      ) : (
        <StackedTable label={m.title} columns={[c.color, c.size, c.sku, c.stock, c.actions]} hiddenHeaders={[c.actions]}>
          {variants.map((variant) => {
            const label = `${variant.colorName} / ${variant.sizeName}`
            return (
              <StackedRow key={variant.id}>
                <StackedCell label={c.color}>
                  <bdi>{variant.colorName}</bdi>
                </StackedCell>
                <StackedCell label={c.size}>
                  <bdi>{variant.sizeName}</bdi>
                </StackedCell>
                <StackedCell label={c.sku}>
                  <bdi className="font-mono text-xs">{variant.sku}</bdi>
                </StackedCell>
                <StackedCell label={c.stock}>
                  <StockEditor
                    key={variant.version}
                    productId={productId}
                    variantId={variant.id}
                    variantLabel={label}
                    stock={variant.stock}
                    version={variant.version}
                    onSaved={saved}
                  />
                </StackedCell>
                <StackedCell label={c.actions}>
                  <DeleteVariantButton
                    productId={productId}
                    variantId={variant.id}
                    variantLabel={`${label} (${variant.sku})`}
                    onResult={setMessage}
                  />
                </StackedCell>
              </StackedRow>
            )
          })}
        </StackedTable>
      )}
      <AddVariantForm productId={productId} colors={colors} sizes={sizes} onResult={setMessage} />
    </section>
  )
}
