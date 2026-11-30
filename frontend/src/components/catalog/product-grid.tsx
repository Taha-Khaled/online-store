import type { ProductSummary } from '@/lib/api/types'
import { ProductCard } from './product-card'

/** Cards in the first row are preloaded (largest visible images on load). */
const PRELOADED_CARDS = 4

export function ProductGrid({ products }: Readonly<{ products: ProductSummary[] }>) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((product, index) => (
        <li key={product.id}>
          <ProductCard product={product} preload={index < PRELOADED_CARDS} />
        </li>
      ))}
    </ul>
  )
}
