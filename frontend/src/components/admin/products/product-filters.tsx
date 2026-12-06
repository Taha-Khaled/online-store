import Link from 'next/link'
import { NativeSelect } from '@/components/admin/native-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { AdminProductListQuery } from '@/lib/admin/products/list-query'
import type { AdminProductSort, Lookups } from '@/lib/api/admin/types'

const SORT_LABELS: Record<AdminProductSort, string> = {
  newest: 'Newest',
  nameAsc: 'Name A–Z',
  nameDesc: 'Name Z–A',
  priceAsc: 'Price: low to high',
  priceDesc: 'Price: high to low',
}

type Flag = 'active' | 'featured' | 'lowStock'

const FLAGS: readonly { name: Flag; label: string; yes: string; no: string }[] = [
  { name: 'active', label: 'Status', yes: 'Active', no: 'Inactive' },
  { name: 'featured', label: 'Featured', yes: 'Featured', no: 'Not featured' },
  { name: 'lowStock', label: 'Stock', yes: 'Low stock', no: 'No low stock' },
]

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
  return (
    <form action="/admin/products" method="get" aria-label="Filter products" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="flex flex-col gap-1.5 lg:col-span-2">
        <Label htmlFor="filter-search">Search</Label>
        <Input id="filter-search" name="search" type="search" maxLength={100} defaultValue={query.search} placeholder="Name, slug or SKU" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-category">Category</Label>
        <NativeSelect id="filter-category" name="categoryId" defaultValue={query.categoryId?.toString() ?? ''}>
          <option value="">All categories</option>
          {categories.map((top) => (
            <optgroup key={top.id} label={top.name}>
              {top.children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.name}
                </option>
              ))}
            </optgroup>
          ))}
        </NativeSelect>
      </div>
      {FLAGS.map((flag) => (
        <div key={flag.name} className="flex flex-col gap-1.5">
          <Label htmlFor={`filter-${flag.name}`}>{flag.label}</Label>
          <NativeSelect id={`filter-${flag.name}`} name={flag.name} defaultValue={flagValue(query[flag.name])}>
            <option value="">Any</option>
            <option value="true">{flag.yes}</option>
            <option value="false">{flag.no}</option>
          </NativeSelect>
        </div>
      ))}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-sort">Sort by</Label>
        <NativeSelect id="filter-sort" name="sort" defaultValue={query.sort}>
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
        <Button type="submit">Apply</Button>
        <Button asChild variant="ghost">
          <Link href="/admin/products">Clear</Link>
        </Button>
      </div>
    </form>
  )
}
