import Image from 'next/image'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import type { ProductSummary } from '@/lib/api/types'
import { getConfig } from '@/lib/config'
import { formatMoney } from '@/lib/format/money'
import { CARD_SIZES, imageAlt, imageSrc, isPlaceholder } from '@/lib/images'

interface ProductCardProps {
  product: ProductSummary
  /** Load the image early (first cards above the fold). */
  preload?: boolean
}

export function ProductCard({ product, preload = false }: Readonly<ProductCardProps>) {
  const src = imageSrc(product.mainImageUrl, getConfig().imagesBaseUrl)
  const colorNames = product.colors.map((color) => color.name).join(', ')

  return (
    <article className="group flex flex-col gap-2">
      <Link href={`/products/${product.slug}`} className="flex flex-col gap-2">
        <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-muted">
          <Image
            src={src}
            alt={imageAlt(product.name)}
            fill
            sizes={CARD_SIZES}
            preload={preload}
            unoptimized={isPlaceholder(src)}
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
          {!product.inStock && (
            <Badge variant="secondary" className="absolute top-2 left-2">
              Out of stock
            </Badge>
          )}
        </div>
        <h3 className="text-sm font-medium">{product.name}</h3>
      </Link>
      <p className="text-sm font-semibold">{formatMoney(product.price)}</p>
      {product.colors.length > 0 && (
        <ul className="flex gap-1.5" aria-label={`Colors: ${colorNames}`}>
          {product.colors.map((color) => (
            <li
              key={color.name}
              title={color.name}
              className="size-4 rounded-full border border-border"
              style={{ backgroundColor: color.hexCode }}
            />
          ))}
        </ul>
      )}
    </article>
  )
}
