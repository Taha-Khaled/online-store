'use client'

import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useT } from '@/i18n/client'

/** Plain GET form to /products, so search works without JavaScript (research R8). */
export function SearchBox() {
  const { header } = useT()
  return (
    <form action="/products" method="get" role="search" className="flex w-full items-center gap-2">
      <label htmlFor="site-search" className="sr-only">
        {header.searchLabel}
      </label>
      <Input id="site-search" type="search" name="search" maxLength={100} placeholder={header.searchPlaceholder} />
      <Button type="submit" variant="outline" size="icon" aria-label={header.search}>
        <Search aria-hidden="true" />
      </Button>
    </form>
  )
}
