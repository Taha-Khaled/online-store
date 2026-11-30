import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { EmptyResults } from '@/components/catalog/empty-results'
import { FilterDrawer } from '@/components/catalog/filter-drawer'
import { Pagination } from '@/components/catalog/pagination'
import { ProductGrid } from '@/components/catalog/product-grid'
import { SortSelect } from '@/components/catalog/sort-select'
import { getFilterOptions, getProducts } from '@/lib/api/catalog'
import { isApiError } from '@/lib/api/errors'
import type { FilterOptions, PagedResult, ProductSummary } from '@/lib/api/types'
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

interface Listing {
  products: PagedResult<ProductSummary>
  filters: FilterOptions
}

/** Products and the filter options of the current category, loaded in parallel; unknown category → 404. */
async function loadListing(query: ProductListQuery): Promise<Listing> {
  try {
    const [products, filters] = await Promise.all([getProducts(toApiParams(query)), getFilterOptions(query.category)])
    return { products, filters }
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
  const { products, filters } = await loadListing(query)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{query.search ? `Results for “${query.search}”` : 'Products'}</h1>
          <p className="text-sm text-muted-foreground" role="status">
            {resultCount(products.totalCount)}
          </p>
        </div>
        <SortSelect query={query} />
      </div>

      <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
        <FilterDrawer query={query} options={filters} />
        <div className="flex flex-col gap-8">
          {products.items.length > 0 ? (
            <>
              <ProductGrid products={products.items} />
              <Pagination query={query} totalPages={products.totalPages} />
            </>
          ) : (
            <EmptyListing query={query} totalCount={products.totalCount} />
          )}
        </div>
      </div>
    </div>
  )
}
