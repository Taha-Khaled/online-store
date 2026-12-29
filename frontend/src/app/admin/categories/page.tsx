import type { Metadata } from 'next'
import { CategoryForm } from '@/components/admin/categories/category-form'
import { CategoryTree } from '@/components/admin/categories/category-tree'
import { getI18n } from '@/i18n/server'
import { loadAdminPage } from '@/lib/admin/load'
import { getLookups } from '@/lib/api/admin/lookups'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.admin.categories.title }
}

/** The category tree with create, rename and delete (spec US4). */
export default async function CategoriesPage() {
  const { categories } = await loadAdminPage('/admin/categories', getLookups)
  const m = (await getI18n()).t.admin.categories

  return (
    <section className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold">{m.title}</h1>
      <CategoryTree categories={categories} />
      <section aria-labelledby="new-category" className="flex flex-col gap-4">
        <h2 id="new-category" className="text-lg font-semibold">
          {m.newCategory}
        </h2>
        <CategoryForm categories={categories} />
      </section>
    </section>
  )
}
