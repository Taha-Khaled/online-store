import Link from 'next/link'
import type { CategoryNode } from '@/lib/api/types'
import { categoryHref } from '@/lib/catalog/product-query'
import { STORE_NAME } from '@/lib/site'

export function SiteFooter({ categories = [] }: Readonly<{ categories?: CategoryNode[] }>) {
  return (
    <footer className="mt-12 border-t bg-muted/40">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <div>
          <p className="font-semibold text-foreground">{STORE_NAME}</p>
          <p>Clothes and shoes. All prices in EGP. Cash on delivery.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            <li>
              <Link href="/products" className="hover:text-foreground">
                All products
              </Link>
            </li>
            {categories.map((category) => (
              <li key={category.slug}>
                <Link href={categoryHref(category.slug)} className="hover:text-foreground">
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
