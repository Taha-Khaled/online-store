import type { Metadata } from 'next'
import Link from 'next/link'
import { AdminPagination } from '@/components/admin/pagination'
import { ProductFilters } from '@/components/admin/products/product-filters'
import { ProductTable } from '@/components/admin/products/product-table'
import { Button } from '@/components/ui/button'
import { getI18n } from '@/i18n/server'
import { loadAdminPage } from '@/lib/admin/load'
import { adminProductsHref, parseAdminProductQuery } from '@/lib/admin/products/list-query'
import { getLookups } from '@/lib/api/admin/lookups'
import { getAdminProducts } from '@/lib/api/admin/products'
import { getConfig } from '@/lib/config'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.admin.products.title }
}

interface ProductsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Every product, inactive ones included, with search, filters, sort and paging kept in the address
 * (spec US2, FR-011). The admin layout already allows admins only.
 */
export default async function AdminProductsPage({ searchParams }: Readonly<ProductsPageProps>) {
  const query = parseAdminProductQuery(await searchParams)
  const [result, lookups] = await loadAdminPage(adminProductsHref(query), () =>
    Promise.all([getAdminProducts(query), getLookups()]),
  )
  const { t, plural, number } = await getI18n()
  const m = t.admin.products

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{m.title}</h1>
        <Button asChild>
          <Link href="/admin/products/new">{m.newProduct}</Link>
        </Button>
      </div>
      <ProductFilters query={query} categories={lookups.categories} />
      <p className="text-sm text-muted-foreground" role="status">
        {plural(m.count, result.totalCount, { count: number(result.totalCount) })}
      </p>
      {result.items.length === 0 ? (
        <p>{m.noMatch}</p>
      ) : (
        <ProductTable products={result.items} imagesBaseUrl={getConfig().imagesBaseUrl} />
      )}
      <AdminPagination
        page={result.page}
        totalPages={result.totalPages}
        hrefFor={(page) => adminProductsHref({ ...query, page })}
      />
    </section>
  )
}
