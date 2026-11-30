'use client'

import { useRouter } from 'next/navigation'
import { type SubmitEvent, useId, useOptimistic, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { FilterOptions } from '@/lib/api/types'
import { productsHref, type ProductListQuery, updateQuery } from '@/lib/catalog/product-query'

interface FilterPanelProps {
  query: ProductListQuery
  options: FilterOptions
}

function toggle(values: readonly string[], value: string): string[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
}

function readPrice(form: FormData, name: string): number | undefined {
  const raw = String(form.get(name) ?? '').trim()
  return raw === '' ? undefined : Number(raw)
}

/**
 * Every change writes the canonical URL (page reset); the page re-renders on the server.
 * The controls show the change at once (optimistic) until the new page arrives.
 */
export function FilterPanel({ query: serverQuery, options }: Readonly<FilterPanelProps>) {
  const router = useRouter()
  const id = useId()
  const [priceError, setPriceError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [query, setOptimisticQuery] = useOptimistic(serverQuery)

  const apply = (change: Partial<ProductListQuery>) => {
    const next = updateQuery(query, change)
    startTransition(() => {
      setOptimisticQuery(next)
      router.push(productsHref(next))
    })
  }

  const applyPrices = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const minPrice = readPrice(form, 'minPrice')
    const maxPrice = readPrice(form, 'maxPrice')
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      setPriceError('The minimum price must not be above the maximum.')
      return
    }
    setPriceError(null)
    apply({ minPrice, maxPrice })
  }

  const hasFilters =
    query.color.length > 0 || query.size.length > 0 || query.minPrice !== undefined || query.maxPrice !== undefined || query.featured

  return (
    <div className="flex flex-col gap-6 text-sm" aria-busy={isPending}>
      {options.colors.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">Colors</legend>
          {options.colors.map((color) => (
            <label key={color.name} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={query.color.includes(color.name)}
                onChange={() => apply({ color: toggle(query.color, color.name) })}
                className="size-4"
              />
              <span aria-hidden="true" className="size-4 rounded-full border" style={{ backgroundColor: color.hexCode }} />
              <span>{color.name}</span>
            </label>
          ))}
        </fieldset>
      )}

      {options.sizes.length > 0 && (
        <fieldset>
          <legend className="mb-2 font-semibold">Sizes</legend>
          <div className="flex flex-wrap gap-2">
            {options.sizes.map((size) => (
              <label
                key={size.name}
                className="flex min-w-11 cursor-pointer items-center justify-center rounded-md border px-2 py-1.5 has-checked:border-foreground has-checked:bg-foreground has-checked:text-background"
              >
                <input
                  type="checkbox"
                  checked={query.size.includes(size.name)}
                  onChange={() => apply({ size: toggle(query.size, size.name) })}
                  className="sr-only"
                />
                <span>{size.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <form onSubmit={applyPrices} key={`${query.minPrice}-${query.maxPrice}`} noValidate>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">Price (EGP)</legend>
          <div className="flex items-center gap-2">
            <label htmlFor={`${id}-min`} className="sr-only">
              Minimum price
            </label>
            <Input
              id={`${id}-min`}
              name="minPrice"
              type="number"
              min={0}
              inputMode="decimal"
              defaultValue={query.minPrice}
              placeholder={options.minPrice === null ? 'Min' : `From ${options.minPrice}`}
            />
            <span aria-hidden="true">–</span>
            <label htmlFor={`${id}-max`} className="sr-only">
              Maximum price
            </label>
            <Input
              id={`${id}-max`}
              name="maxPrice"
              type="number"
              min={0}
              inputMode="decimal"
              defaultValue={query.maxPrice}
              placeholder={options.maxPrice === null ? 'Max' : `To ${options.maxPrice}`}
            />
          </div>
          {priceError && (
            <p role="alert" className="text-destructive">
              {priceError}
            </p>
          )}
          <Button type="submit" variant="outline" size="sm" className="self-start">
            Apply price
          </Button>
        </fieldset>
      </form>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={query.featured}
          onChange={() => apply({ featured: !query.featured })}
          className="size-4"
        />
        <span>Featured only</span>
      </label>

      {hasFilters && (
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => apply({ color: [], size: [], minPrice: undefined, maxPrice: undefined, featured: false })}
        >
          Clear filters
        </Button>
      )}
    </div>
  )
}
