import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { ProductView } from '@/components/product/product-view'
import { getProduct } from '@/lib/api/catalog'
import type { ProductDetails } from '@/lib/api/types'
import { categoryHref } from '@/lib/catalog/product-query'
import { getConfig } from '@/lib/config'
import { formatMoney } from '@/lib/format/money'
import { withAbsoluteImageUrls } from '@/lib/images'
import { metaDescription } from '@/lib/seo'

interface ProductPageProps {
  params: Promise<{ slug: string }>
}

/** One API call per request, shared by the metadata and the page. */
const loadProduct = cache(async (slug: string): Promise<ProductDetails> => {
  const product = await getProduct(slug)
  if (!product) notFound()
  return product
})

export async function generateMetadata({ params }: Readonly<ProductPageProps>): Promise<Metadata> {
  const product = await loadProduct((await params).slug)
  return { title: product.name, description: metaDescription(product.description) }
}

export default async function ProductPage({ params }: Readonly<ProductPageProps>) {
  const product = await loadProduct((await params).slug)
  const { category } = product

  return (
    <ProductView product={withAbsoluteImageUrls(product, getConfig().imagesBaseUrl)}>
      <div className="flex flex-col gap-3">
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
          <span>{category.parentName}</span>
          <span aria-hidden="true"> / </span>
          <Link href={categoryHref(category.slug)} className="hover:text-foreground hover:underline">
            {category.name}
          </Link>
        </nav>
        <h1 className="text-2xl font-semibold sm:text-3xl">{product.name}</h1>
        <p className="text-xl font-semibold">{formatMoney(product.price)}</p>
        <p className="whitespace-pre-line text-muted-foreground">{product.description}</p>
      </div>
    </ProductView>
  )
}
