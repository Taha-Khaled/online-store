import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ImageGrid } from '@/components/admin/images/image-grid'
import { ProductForm } from '@/components/admin/products/product-form'
import { StatusPanel } from '@/components/admin/products/status-panel'
import { VariantsTable } from '@/components/admin/variants/variants-table'
import { getI18n } from '@/i18n/server'
import { parseId } from '@/lib/admin/id'
import { loadAdminPage } from '@/lib/admin/load'
import { getLookups } from '@/lib/api/admin/lookups'
import { getAdminProduct } from '@/lib/api/admin/products'
import type { AdminProductDetails } from '@/lib/api/admin/types'
import { getConfig } from '@/lib/config'
import { imageAlt, imageSrc } from '@/lib/images'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.admin.products.editTitle }
}

interface EditProductPageProps {
  params: Promise<{ id: string }>
}

const formValues = (product: AdminProductDetails) => ({
  name: product.name,
  slug: product.slug,
  description: product.description,
  price: product.price,
  categoryId: product.category.id,
  isFeatured: product.isFeatured,
})

/** The images with absolute URLs and alt text, for the client grid. */
const gridImages = (product: AdminProductDetails, imagesBaseUrl: string) =>
  product.images.map((image) => ({
    ...image,
    src: imageSrc(image.url, imagesBaseUrl),
    alt: imageAlt(product.name, image.colorName ?? undefined),
  }))

/** The colors the product has variants in: the only colors an image can belong to. */
function variantColors(product: AdminProductDetails) {
  const colors = new Map(product.variants.map((variant) => [variant.colorId, variant.colorName]))
  return [...colors].map(([id, name]) => ({ id, name }))
}

/** A product's details, status, variants and images (spec US2, US3); a malformed or unknown id is the 404 page. */
export default async function EditProductPage({ params }: Readonly<EditProductPageProps>) {
  const { id: rawId } = await params
  const id = parseId(rawId)
  if (id === null) notFound()
  const path = `/admin/products/${id}`
  const [product, lookups] = await loadAdminPage(path, () => Promise.all([getAdminProduct(id), getLookups()]))
  if (!product) notFound()
  const m = (await getI18n()).t.admin.products

  return (
    <section className="flex flex-col gap-6">
      <Link href="/admin/products" className="text-sm text-muted-foreground hover:underline">
        {m.backToList}
      </Link>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">
          <bdi>{product.name}</bdi>
        </h1>
        <p className="text-sm text-muted-foreground">
          <bdi>
            {product.category.parentName} → {product.category.name} · /products/{product.slug}
          </bdi>
        </p>
      </div>
      <StatusPanel productId={product.id} productName={product.name} isActive={product.isActive} />
      <section aria-labelledby="product-details" className="flex flex-col gap-4">
        <h2 id="product-details" className="text-lg font-semibold">
          {m.details}
        </h2>
        <ProductForm categories={lookups.categories} product={{ id: product.id, values: formValues(product) }} />
      </section>
      <VariantsTable productId={product.id} variants={product.variants} colors={lookups.colors} sizes={lookups.sizes} />
      <ImageGrid productId={product.id} images={gridImages(product, getConfig().imagesBaseUrl)} colors={variantColors(product)} />
    </section>
  )
}
