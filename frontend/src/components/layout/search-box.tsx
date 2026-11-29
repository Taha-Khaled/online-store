import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

/** Plain GET form to /products, so search works without JavaScript (research R8). */
export function SearchBox() {
  return (
    <form action="/products" method="get" role="search" className="flex w-full items-center gap-2">
      <label htmlFor="site-search" className="sr-only">
        Search products
      </label>
      <Input id="site-search" type="search" name="search" maxLength={100} placeholder="Search products" />
      <Button type="submit" variant="outline" size="icon" aria-label="Search">
        <Search aria-hidden="true" />
      </Button>
    </form>
  )
}
