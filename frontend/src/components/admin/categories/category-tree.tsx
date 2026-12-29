'use client'

import { useState } from 'react'
import { Notice } from '@/components/admin/notice'
import type { PanelMessage } from '@/components/admin/variants/variants-table'
import { useI18n } from '@/i18n/client'
import type { Lookups } from '@/lib/api/admin/types'
import { DeleteCategoryButton } from './delete-category-button'
import { RenameCategory } from './rename-category'

interface TreeCategory {
  id: number
  name: string
  slug: string
}

interface CategoryRowProps {
  category: TreeCategory
  onResult: (message: PanelMessage | null) => void
}

function CategoryRow({ category, onResult }: Readonly<CategoryRowProps>) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2">
      <div className="flex flex-col">
        <bdi className="font-medium">{category.name}</bdi>
        <code className="text-xs text-muted-foreground">
          <bdi>{category.slug}</bdi>
        </code>
      </div>
      <div className="flex items-start gap-2">
        {/* Keyed by name, so a finished rename starts again from the saved name. */}
        <RenameCategory key={category.name} categoryId={category.id} name={category.name} slug={category.slug} onResult={onResult} />
        <DeleteCategoryButton categoryId={category.id} name={category.name} onResult={onResult} />
      </div>
    </div>
  )
}

/** The category tree with each slug, rename and delete (spec FR-023 – FR-026). One message area. */
export function CategoryTree({ categories }: Readonly<{ categories: Lookups['categories'] }>) {
  const [message, setMessage] = useState<PanelMessage | null>(null)
  const { t, format } = useI18n()
  const m = t.admin.categories

  return (
    <section aria-labelledby="category-tree" className="flex flex-col gap-4">
      <h2 id="category-tree" className="text-lg font-semibold">
        {m.tree}
      </h2>
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      {categories.length === 0 ? (
        <p className="text-sm text-muted-foreground">{m.none}</p>
      ) : (
        <ul aria-label={m.title} className="flex flex-col gap-3">
          {categories.map((top) => (
            <li key={top.id} aria-label={top.name} className="flex flex-col gap-2">
              <CategoryRow category={top} onResult={setMessage} />
              {top.children.length > 0 && (
                <ul aria-label={format(m.subcategoriesOf, { name: top.name })} className="ms-6 flex flex-col gap-2">
                  {top.children.map((child) => (
                    <li key={child.id} aria-label={child.name}>
                      <CategoryRow category={child} onResult={setMessage} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
