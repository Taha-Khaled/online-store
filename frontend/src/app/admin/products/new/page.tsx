import type { Metadata } from 'next'
import Link from 'next/link'
import { ProductForm } from '@/components/admin/products/product-form'
import { loadAdminPage } from '@/lib/admin/load'
import { getLookups } from '@/lib/api/admin/lookups'

export const metadata: Metadata = { title: 'New product' }

/** Creates a product; it starts inactive and the admin lands on its edit page (spec US2). */
export default async function NewProductPage() {
  const lookups = await loadAdminPage('/admin/products/new', getLookups)

  return (
    <section className="flex flex-col gap-6">
      <Link href="/admin/products" className="text-sm text-muted-foreground hover:underline">
        ← Products
      </Link>
      <h1 className="text-2xl font-semibold">New product</h1>
      <p className="text-sm text-muted-foreground">New products start inactive. Add variants and images, then activate it.</p>
      <ProductForm categories={lookups.categories} />
    </section>
  )
}
