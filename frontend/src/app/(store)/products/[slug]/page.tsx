import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import type { CartMode } from '@/components/product/add-to-cart'
import { ProductView } from '@/components/product/product-view'
import { getI18n } from '@/i18n/server'
import { getProduct } from '@/lib/api/catalog'
import type { ProductDetails } from '@/lib/api/types'
import { getSession } from '@/lib/auth/session'
import { categoryHref } from '@/lib/catalog/product-query'
import { getConfig } from '@/lib/config'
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

/** Visitors add to the guest cart, customers to the server cart; admins have no cart (006 FR-003). */
async function cartMode(): Promise<CartMode> {
  const session = await getSession()
  if (!session) return 'guest'
  return session.user.role === 'Customer' ? 'customer' : 'none'
}

export default async function ProductPage({ params }: Readonly<ProductPageProps>) {
  const [product, mode, { t, money }] = await Promise.all([params.then(({ slug }) => loadProduct(slug)), cartMode(), getI18n()])
  const { category } = product

  return (
    <ProductView product={withAbsoluteImageUrls(product, getConfig().imagesBaseUrl)} cartMode={mode}>
      <div className="flex flex-col gap-3">
        <nav aria-label={t.catalog.breadcrumb} className="text-sm text-muted-foreground">
          <bdi>{category.parentName}</bdi>
          <span aria-hidden="true"> / </span>
          <Link href={categoryHref(category.slug)} className="hover:text-foreground hover:underline">
            <bdi>{category.name}</bdi>
          </Link>
        </nav>
        <h1 className="text-2xl font-semibold sm:text-3xl">
          <bdi>{product.name}</bdi>
        </h1>
        <p className="text-xl font-semibold">{money(product.price)}</p>
        <p className="whitespace-pre-line text-muted-foreground">
          <bdi>{product.description}</bdi>
        </p>
      </div>
    </ProductView>
  )
}
