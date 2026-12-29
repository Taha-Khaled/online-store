import type { Metadata } from 'next'
import Link from 'next/link'
import { ProductForm } from '@/components/admin/products/product-form'
import { getI18n } from '@/i18n/server'
import { loadAdminPage } from '@/lib/admin/load'
import { getLookups } from '@/lib/api/admin/lookups'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.admin.products.newProduct }
}

/** Creates a product; it starts inactive and the admin lands on its edit page (spec US2). */
export default async function NewProductPage() {
  const lookups = await loadAdminPage('/admin/products/new', getLookups)
  const m = (await getI18n()).t.admin.products

  return (
    <section className="flex flex-col gap-6">
      <Link href="/admin/products" className="text-sm text-muted-foreground hover:underline">
        {m.backToList}
      </Link>
      <h1 className="text-2xl font-semibold">{m.newProduct}</h1>
      <p className="text-sm text-muted-foreground">{m.newIntro}</p>
      <ProductForm categories={lookups.categories} />
    </section>
  )
}
