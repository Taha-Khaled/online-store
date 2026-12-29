import Image from 'next/image'
import Link from 'next/link'
import type { ProductSummary } from '@/lib/api/types'
import { getConfig } from '@/lib/config'
import { CARD_SIZES, imageAlt, imageSrc, isPlaceholder } from '@/lib/images'
import { CardPrice, ColorSwatches, OutOfStockBadge } from './product-card-parts'

interface ProductCardProps {
  product: ProductSummary
  /** Load the image early (first cards above the fold). */
  preload?: boolean
}

export function ProductCard({ product, preload = false }: Readonly<ProductCardProps>) {
  const src = imageSrc(product.mainImageUrl, getConfig().imagesBaseUrl)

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
          {!product.inStock && <OutOfStockBadge />}
        </div>
        <h3 className="text-sm font-medium">
          <bdi>{product.name}</bdi>
        </h3>
      </Link>
      <CardPrice amount={product.price} />
      <ColorSwatches colors={product.colors} />
    </article>
  )
}
