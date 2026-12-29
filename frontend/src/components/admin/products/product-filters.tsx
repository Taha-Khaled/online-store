'use client'

import Link from 'next/link'
import { NativeSelect } from '@/components/admin/native-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useT } from '@/i18n/client'
import type { AdminProductListQuery } from '@/lib/admin/products/list-query'
import type { AdminProductSort, Lookups } from '@/lib/api/admin/types'
import { ChildCategoryOptions } from './child-category-options'

const SORTS: readonly AdminProductSort[] = ['newest', 'nameAsc', 'nameDesc', 'priceAsc', 'priceDesc']

type Flag = 'active' | 'featured' | 'lowStock'

const flagValue = (value: boolean | undefined) => (value === undefined ? '' : String(value))

interface ProductFiltersProps {
  query: AdminProductListQuery
  categories: Lookups['categories']
}

/**
 * The product list's filters as a plain GET form (research R11): submitting starts again at page 1;
 * values the server cannot read fall back to their defaults one by one.
 */
export function ProductFilters({ query, categories }: Readonly<ProductFiltersProps>) {
  const products = useT().admin.products
  const m = products.filters
  const flags: readonly { name: Flag; label: string; yes: string; no: string }[] = [
    { name: 'active', label: m.status, yes: products.active, no: products.inactive },
    { name: 'featured', label: m.featured, yes: m.featured, no: m.notFeatured },
    { name: 'lowStock', label: m.stock, yes: products.lowStock, no: m.noLowStock },
  ]

  return (
    <form action="/admin/products" method="get" aria-label={m.label} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="flex flex-col gap-1.5 lg:col-span-2">
        <Label htmlFor="filter-search">{m.search}</Label>
        <Input id="filter-search" name="search" type="search" maxLength={100} defaultValue={query.search} placeholder={m.searchPlaceholder} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-category">{m.category}</Label>
        <NativeSelect id="filter-category" name="categoryId" defaultValue={query.categoryId?.toString() ?? ''}>
          <option value="">{m.allCategories}</option>
          <ChildCategoryOptions categories={categories} />
        </NativeSelect>
      </div>
      {flags.map((flag) => (
        <div key={flag.name} className="flex flex-col gap-1.5">
          <Label htmlFor={`filter-${flag.name}`}>{flag.label}</Label>
          <NativeSelect id={`filter-${flag.name}`} name={flag.name} defaultValue={flagValue(query[flag.name])}>
            <option value="">{m.any}</option>
            <option value="true">{flag.yes}</option>
            <option value="false">{flag.no}</option>
          </NativeSelect>
        </div>
      ))}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-sort">{m.sortBy}</Label>
        <NativeSelect id="filter-sort" name="sort" defaultValue={query.sort}>
          {SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {products.sort[sort]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
        <Button type="submit">{m.apply}</Button>
        <Button asChild variant="ghost">
          <Link href="/admin/products">{m.clear}</Link>
        </Button>
      </div>
    </form>
  )
}
