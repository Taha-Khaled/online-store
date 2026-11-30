'use client'

import { SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import type { FilterOptions } from '@/lib/api/types'
import type { ProductListQuery } from '@/lib/catalog/product-query'
import { FilterPanel } from './filter-panel'

interface FilterDrawerProps {
  query: ProductListQuery
  options: FilterOptions
}

function activeFilterCount(query: ProductListQuery): number {
  const priceFilters = [query.minPrice, query.maxPrice].filter((price) => price !== undefined).length
  return query.color.length + query.size.length + priceFilters + (query.featured ? 1 : 0)
}

/** Filters in a drawer on phones (below `md`), in a sidebar from `md` (contracts/routes.md). */
export function FilterDrawer({ query, options }: Readonly<FilterDrawerProps>) {
  const count = activeFilterCount(query)

  return (
    <div>
      <div className="md:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline">
              <SlidersHorizontal aria-hidden="true" />
              Filters{count > 0 ? ` (${count})` : ''}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
              <SheetDescription>Narrow the products by color, size and price.</SheetDescription>
            </SheetHeader>
            <div className="px-4 pb-6">
              <FilterPanel query={query} options={options} />
            </div>
          </SheetContent>
        </Sheet>
      </div>
      <aside aria-label="Filters" className="hidden md:block">
        <FilterPanel query={query} options={options} />
      </aside>
    </div>
  )
}
