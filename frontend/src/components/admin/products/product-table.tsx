import Image from 'next/image'
import Link from 'next/link'
import { StackedCell, StackedRow, StackedTable } from '@/components/admin/stacked-table'
import { Badge } from '@/components/ui/badge'
import type { AdminProductListItem } from '@/lib/api/admin/types'
import { getConfig } from '@/lib/config'
import { formatMoney } from '@/lib/format/money'
import { imageAlt, imageSrc, isPlaceholder } from '@/lib/images'

const COLUMNS = ['Image', 'Name', 'Category', 'Price', 'Status', 'Variants', 'Stock'] as const

function ProductRow({ product, imagesBaseUrl }: Readonly<{ product: AdminProductListItem; imagesBaseUrl: string }>) {
  const src = imageSrc(product.mainImageUrl, imagesBaseUrl)
  return (
    <StackedRow>
      <StackedCell label="Image">
        <div className="relative size-12 shrink-0 overflow-hidden rounded-md bg-muted">
          <Image src={src} alt={imageAlt(product.name)} fill sizes="48px" unoptimized={isPlaceholder(src)} className="object-cover" />
        </div>
      </StackedCell>
      <StackedCell label="Name">
        <Link href={`/admin/products/${product.id}`} className="font-medium hover:underline">
          {product.name}
        </Link>
      </StackedCell>
      <StackedCell label="Category">{product.category.name}</StackedCell>
      <StackedCell label="Price">
        <span className="tabular-nums">{formatMoney(product.price)}</span>
      </StackedCell>
      <StackedCell label="Status">
        <span className="flex flex-wrap gap-1">
          <Badge variant={product.isActive ? 'default' : 'outline'}>{product.isActive ? 'Active' : 'Inactive'}</Badge>
          {product.isFeatured && <Badge variant="secondary">Featured</Badge>}
        </span>
      </StackedCell>
      <StackedCell label="Variants">
        <span className="tabular-nums">{product.variantCount}</span>
      </StackedCell>
      <StackedCell label="Stock">
        <span className="flex flex-wrap items-center gap-1">
          <span className="tabular-nums">{product.totalStock}</span>
          {product.hasLowStock && <Badge variant="destructive">Low stock</Badge>}
        </span>
      </StackedCell>
    </StackedRow>
  )
}

/** The admin product list: inactive products included (spec FR-011). */
export function ProductTable({ products }: Readonly<{ products: AdminProductListItem[] }>) {
  const { imagesBaseUrl } = getConfig()
  return (
    <StackedTable label="Products" columns={COLUMNS} hiddenHeaders={['Image']}>
      {products.map((product) => (
        <ProductRow key={product.id} product={product} imagesBaseUrl={imagesBaseUrl} />
      ))}
    </StackedTable>
  )
}
