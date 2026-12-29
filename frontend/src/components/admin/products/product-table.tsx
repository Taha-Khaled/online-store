'use client'

import Image from 'next/image'
import Link from 'next/link'
import { StackedCell, StackedRow, StackedTable } from '@/components/admin/stacked-table'
import { Badge } from '@/components/ui/badge'
import { useI18n } from '@/i18n/client'
import type { AdminProductListItem } from '@/lib/api/admin/types'
import { imageAlt, imageSrc, isPlaceholder } from '@/lib/images'

interface ProductTableProps {
  products: AdminProductListItem[]
  /** The images origin from the server's config. */
  imagesBaseUrl: string
}

/** The admin product list: inactive products included (spec FR-011). */
export function ProductTable({ products, imagesBaseUrl }: Readonly<ProductTableProps>) {
  const { t, money, number } = useI18n()
  const m = t.admin.products
  const c = m.columns

  return (
    <StackedTable label={m.title} columns={[c.image, c.name, c.category, c.price, c.status, c.variants, c.stock]} hiddenHeaders={[c.image]}>
      {products.map((product) => {
        const src = imageSrc(product.mainImageUrl, imagesBaseUrl)
        return (
          <StackedRow key={product.id}>
            <StackedCell label={c.image}>
              <div className="relative size-12 shrink-0 overflow-hidden rounded-md bg-muted">
                <Image src={src} alt={imageAlt(product.name)} fill sizes="48px" unoptimized={isPlaceholder(src)} className="object-cover" />
              </div>
            </StackedCell>
            <StackedCell label={c.name}>
              <Link href={`/admin/products/${product.id}`} className="font-medium hover:underline">
                <bdi>{product.name}</bdi>
              </Link>
            </StackedCell>
            <StackedCell label={c.category}>
              <bdi>{product.category.name}</bdi>
            </StackedCell>
            <StackedCell label={c.price}>
              <span className="tabular-nums">{money(product.price)}</span>
            </StackedCell>
            <StackedCell label={c.status}>
              <span className="flex flex-wrap gap-1">
                <Badge variant={product.isActive ? 'default' : 'outline'}>{product.isActive ? m.active : m.inactive}</Badge>
                {product.isFeatured && <Badge variant="secondary">{m.featured}</Badge>}
              </span>
            </StackedCell>
            <StackedCell label={c.variants}>
              <span className="tabular-nums">{number(product.variantCount)}</span>
            </StackedCell>
            <StackedCell label={c.stock}>
              <span className="flex flex-wrap items-center gap-1">
                <span className="tabular-nums">{number(product.totalStock)}</span>
                {product.hasLowStock && <Badge variant="destructive">{m.lowStock}</Badge>}
              </span>
            </StackedCell>
          </StackedRow>
        )
      })}
    </StackedTable>
  )
}
