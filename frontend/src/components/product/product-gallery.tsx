'use client'

import Image from 'next/image'
import { useState } from 'react'
import { useI18n } from '@/i18n/client'
import type { ProductImage } from '@/lib/api/types'
import { GALLERY_SIZES, imageAlt, isPlaceholder, PLACEHOLDER_IMAGE } from '@/lib/images'
import { cn } from '@/lib/utils'

interface ProductGalleryProps {
  productName: string
  colorName: string
  /** The selected color's images with absolute URLs (resolved on the server). */
  images: ProductImage[]
}

function mainFirst(images: ProductImage[]): string[] {
  const sorted = [...images].sort((a, b) => Number(b.isMain) - Number(a.isMain))
  return sorted.length > 0 ? sorted.map((image) => image.url) : [PLACEHOLDER_IMAGE]
}

/**
 * Images of the selected color, main image first. Give it `key={colorName}` so switching colors
 * starts again on the main image.
 */
export function ProductGallery({ productName, colorName, images }: Readonly<ProductGalleryProps>) {
  const { t, format } = useI18n()
  const sources = mainFirst(images)
  const [active, setActive] = useState(0)
  const src = sources[Math.min(active, sources.length - 1)]
  const alt = imageAlt(productName, colorName)

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-muted">
        <Image
          src={src}
          alt={alt}
          fill
          sizes={GALLERY_SIZES}
          preload={active === 0}
          unoptimized={isPlaceholder(src)}
          className="object-cover"
        />
      </div>
      {sources.length > 1 && (
        <ul className="flex gap-2" aria-label={t.product.images}>
          {sources.map((thumb, index) => (
            <li key={thumb}>
              <button
                type="button"
                aria-label={format(t.product.showImage, { index: index + 1, total: sources.length })}
                aria-pressed={index === active}
                onClick={() => setActive(index)}
                className={cn(
                  'relative block size-16 overflow-hidden rounded-md border-2',
                  index === active ? 'border-foreground' : 'border-transparent',
                )}
              >
                <Image src={thumb} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
