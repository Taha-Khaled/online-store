import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { EmptyResults } from '@/components/catalog/empty-results'
import { FilterDrawer } from '@/components/catalog/filter-drawer'
import { Pagination } from '@/components/catalog/pagination'
import { ProductGrid } from '@/components/catalog/product-grid'
import { SortSelect } from '@/components/catalog/sort-select'
import { interpolateNodes } from '@/i18n/format'
import { getI18n } from '@/i18n/server'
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

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.meta.products, description: t.meta.productsDescription }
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

interface EmptyListingProps {
  query: ProductListQuery
  totalCount: number
  messages: { pastEnd: string; backToFirstPage: string }
}

function EmptyListing({ query, totalCount, messages }: Readonly<EmptyListingProps>) {
  if (totalCount > 0) {
    return (
      <EmptyResults
        message={messages.pastEnd}
        actionHref={productsHref(updateQuery(query, { page: 1 }))}
        actionLabel={messages.backToFirstPage}
      />
    )
  }
  return <EmptyResults />
}

export default async function ProductsPage({ searchParams }: Readonly<ProductsPageProps>) {
  const query = parseProductQuery(await searchParams)
  const [{ products, filters }, { t, plural }] = await Promise.all([loadListing(query), getI18n()])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{query.search ? interpolateNodes(t.catalog.resultsFor, { search: <bdi>{query.search}</bdi> }) : t.catalog.heading}</h1>
          <p className="text-sm text-muted-foreground" role="status">
            {plural(t.catalog.count, products.totalCount)}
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
            <EmptyListing
              query={query}
              totalCount={products.totalCount}
              messages={{ pastEnd: t.catalog.pastEnd, backToFirstPage: t.common.backToFirstPage }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
