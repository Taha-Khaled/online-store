import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { EmptyResults } from '@/components/catalog/empty-results'
import { Pagination } from '@/components/catalog/pagination'
import { ProductGrid } from '@/components/catalog/product-grid'
import { SortSelect } from '@/components/catalog/sort-select'
import { getProducts } from '@/lib/api/catalog'
import { isApiError } from '@/lib/api/errors'
import type { PagedResult, ProductSummary } from '@/lib/api/types'
import {
  parseProductQuery,
  productsHref,
  type ProductListQuery,
  toApiParams,
  updateQuery,
} from '@/lib/catalog/product-query'

export const metadata: Metadata = {
  title: 'Products',
  description: 'Browse clothes and shoes by category, color, size and price.',
}

interface ProductsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** The listing for a query; an unknown category is the 404 page (data-model.md "Product list query"). */
async function loadProducts(query: ProductListQuery): Promise<PagedResult<ProductSummary>> {
  try {
    return await getProducts(toApiParams(query))
  } catch (error) {
    if (isApiError(error) && error.code === 'categoryNotFound') notFound()
    throw error
  }
}

function resultCount(total: number): string {
  return total === 1 ? '1 product' : `${total} products`
}

function EmptyListing({ query, totalCount }: Readonly<{ query: ProductListQuery; totalCount: number }>) {
  if (totalCount > 0) {
    return (
      <EmptyResults
        message="This page is past the end of the results."
        actionHref={productsHref(updateQuery(query, { page: 1 }))}
        actionLabel="Back to page 1"
      />
    )
  }
  return <EmptyResults />
}

export default async function ProductsPage({ searchParams }: Readonly<ProductsPageProps>) {
  const query = parseProductQuery(await searchParams)
  const listing = await loadProducts(query)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{query.search ? `Results for “${query.search}”` : 'Products'}</h1>
          <p className="text-sm text-muted-foreground" role="status">
            {resultCount(listing.totalCount)}
          </p>
        </div>
        <SortSelect query={query} />
      </div>

      {listing.items.length > 0 ? (
        <>
          <ProductGrid products={listing.items} />
          <Pagination query={query} totalPages={listing.totalPages} />
        </>
      ) : (
        <EmptyListing query={query} totalCount={listing.totalCount} />
      )}
    </div>
  )
}
