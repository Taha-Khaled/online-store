import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { AdminProductListItem } from '@/lib/api/admin/types'
import { getConfig } from '@/lib/config'
import { formatMoney } from '@/lib/format/money'
import { imageAlt, imageSrc, isPlaceholder } from '@/lib/images'

const COLUMNS = ['Image', 'Name', 'Category', 'Price', 'Status', 'Variants', 'Stock'] as const

/** Below `md` each row is a stacked card and every cell shows its column name (routes.md). */
function Cell({ label, children }: Readonly<{ label: (typeof COLUMNS)[number]; children: ReactNode }>) {
  return (
    <TableCell
      data-label={label}
      className="flex gap-2 px-0 py-1 whitespace-normal before:w-24 before:shrink-0 before:text-muted-foreground before:content-[attr(data-label)] md:table-cell md:px-2 md:py-2 md:before:content-none"
    >
      {children}
    </TableCell>
  )
}

function ProductRow({ product, imagesBaseUrl }: Readonly<{ product: AdminProductListItem; imagesBaseUrl: string }>) {
  const src = imageSrc(product.mainImageUrl, imagesBaseUrl)
  return (
    <TableRow className="flex flex-col border-b py-3 md:table-row md:py-0">
      <Cell label="Image">
        <div className="relative size-12 shrink-0 overflow-hidden rounded-md bg-muted">
          <Image src={src} alt={imageAlt(product.name)} fill sizes="48px" unoptimized={isPlaceholder(src)} className="object-cover" />
        </div>
      </Cell>
      <Cell label="Name">
        <Link href={`/admin/products/${product.id}`} className="font-medium hover:underline">
          {product.name}
        </Link>
      </Cell>
      <Cell label="Category">{product.category.name}</Cell>
      <Cell label="Price">
        <span className="tabular-nums">{formatMoney(product.price)}</span>
      </Cell>
      <Cell label="Status">
        <span className="flex flex-wrap gap-1">
          <Badge variant={product.isActive ? 'default' : 'outline'}>{product.isActive ? 'Active' : 'Inactive'}</Badge>
          {product.isFeatured && <Badge variant="secondary">Featured</Badge>}
        </span>
      </Cell>
      <Cell label="Variants">
        <span className="tabular-nums">{product.variantCount}</span>
      </Cell>
      <Cell label="Stock">
        <span className="flex flex-wrap items-center gap-1">
          <span className="tabular-nums">{product.totalStock}</span>
          {product.hasLowStock && <Badge variant="destructive">Low stock</Badge>}
        </span>
      </Cell>
    </TableRow>
  )
}

/** The admin product list: inactive products included (spec FR-011). */
export function ProductTable({ products }: Readonly<{ products: AdminProductListItem[] }>) {
  const { imagesBaseUrl } = getConfig()
  return (
    <Table aria-label="Products" className="block md:table">
      <TableHeader className="hidden md:table-header-group">
        <TableRow>
          {COLUMNS.map((column) => (
            <TableHead key={column}>{column === 'Image' ? <span className="sr-only">Image</span> : column}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody className="block md:table-row-group">
        {products.map((product) => (
          <ProductRow key={product.id} product={product} imagesBaseUrl={imagesBaseUrl} />
        ))}
      </TableBody>
    </Table>
  )
}
