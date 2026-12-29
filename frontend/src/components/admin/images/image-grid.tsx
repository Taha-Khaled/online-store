'use client'

import { useState } from 'react'
import { Notice } from '@/components/admin/notice'
import type { PanelMessage } from '@/components/admin/variants/variants-table'
import { useI18n } from '@/i18n/client'
import { ImageCard, type ImageCardImage } from './image-card'
import { ImageUploadForm } from './image-upload-form'

export interface GridImage extends ImageCardImage {
  colorId: number | null
  colorName: string | null
}

interface ImageGridProps {
  productId: number
  images: GridImage[]
  /** The colors the product has variants in, for the upload form. */
  colors: { id: number; name: string }[]
}

interface ImageGroup {
  key: string
  name: string
  images: GridImage[]
}

/** Groups by color in first-seen order, "No color" (
oColor) last; each group in display order. */
function groupByColor(images: readonly GridImage[], noColor: string): ImageGroup[] {
  const groups = new Map<string, ImageGroup>()
  for (const image of images) {
    const key = image.colorId === null ? 'none' : String(image.colorId)
    const group = groups.get(key) ?? { key, name: image.colorName ?? noColor, images: [] }
    group.images.push(image)
    groups.set(key, group)
  }
  const sorted = [...groups.values()].map((group) => ({ ...group, images: group.images.toSorted((a, b) => a.displayOrder - b.displayOrder) }))
  return sorted.toSorted((a, b) => Number(a.key === 'none') - Number(b.key === 'none'))
}

/**
 * The product's images grouped by color, with the main image and display order of each group, and
 * the upload form (spec FR-021). One message area, so a notice stays after the page refreshes.
 */
export function ImageGrid({ productId, images, colors }: Readonly<ImageGridProps>) {
  const [message, setMessage] = useState<PanelMessage | null>(null)
  const { t, format, number } = useI18n()
  const m = t.admin.images

  return (
    <section aria-labelledby="product-images" className="flex flex-col gap-4">
      <h2 id="product-images" className="text-lg font-semibold">
        {m.title}
      </h2>
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      {images.length === 0 && <p className="text-sm text-muted-foreground">{m.none}</p>}
      {groupByColor(images, m.noColor).map((group) => (
        <section key={group.key} aria-labelledby={`image-group-${group.key}`} className="flex flex-col gap-2">
          <h3 id={`image-group-${group.key}`} className="font-medium">
            <bdi>{group.name}</bdi>
          </h3>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {group.images.map((image, index) => (
              <ImageCard
                key={`${image.id}-${image.displayOrder}`}
                productId={productId}
                image={image}
                label={format(m.label, { color: group.name, index: number(index + 1) })}
                onResult={setMessage}
              />
            ))}
          </ul>
        </section>
      ))}
      <ImageUploadForm productId={productId} colors={colors} onResult={setMessage} />
    </section>
  )
}
