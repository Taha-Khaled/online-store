import type { Metadata } from 'next'
import { CategoryForm } from '@/components/admin/categories/category-form'
import { CategoryTree } from '@/components/admin/categories/category-tree'
import { loadAdminPage } from '@/lib/admin/load'
import { getLookups } from '@/lib/api/admin/lookups'

export const metadata: Metadata = { title: 'Categories' }

/** The category tree with create, rename and delete (spec US4). */
export default async function CategoriesPage() {
  const { categories } = await loadAdminPage('/admin/categories', getLookups)

  return (
    <section className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold">Categories</h1>
      <CategoryTree categories={categories} />
      <section aria-labelledby="new-category" className="flex flex-col gap-4">
        <h2 id="new-category" className="text-lg font-semibold">
          New category
        </h2>
        <CategoryForm categories={categories} />
      </section>
    </section>
  )
}
