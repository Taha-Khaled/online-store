'use client'

import { Badge } from '@/components/ui/badge'
import { useI18n } from '@/i18n/client'
import type { ProductSummary } from '@/lib/api/types'

// The text of a product card in the visitor's language. The card itself stays a Server Component
// (it reads the images host from the server config); only these small parts read the language.

export function CardPrice({ amount }: Readonly<{ amount: number }>) {
  const { money } = useI18n()
  return <p className="text-sm font-semibold">{money(amount)}</p>
}

export function OutOfStockBadge() {
  const { t } = useI18n()
  return (
    <Badge variant="secondary" className="absolute top-2 start-2">
      {t.catalog.outOfStock}
    </Badge>
  )
}

export function ColorSwatches({ colors }: Readonly<{ colors: ProductSummary['colors'] }>) {
  const { t, format } = useI18n()
  if (colors.length === 0) return null
  const names = colors.map((color) => color.name).join(', ')

  return (
    <ul className="flex gap-1.5" aria-label={format(t.catalog.colorsOf, { colors: names })}>
      {colors.map((color) => (
        <li
          key={color.name}
          title={color.name}
          className="size-4 rounded-full border border-border"
          style={{ backgroundColor: color.hexCode }}
        />
      ))}
    </ul>
  )
}
