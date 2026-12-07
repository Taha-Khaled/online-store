import type { Lookups } from '@/lib/api/admin/types'

/** `<option>`s for the child categories only, grouped under their top-level category (FR-012). */
export function ChildCategoryOptions({ categories }: Readonly<{ categories: Lookups['categories'] }>) {
  return categories.map((top) => (
    <optgroup key={top.id} label={top.name}>
      {top.children.map((child) => (
        <option key={child.id} value={child.id}>
          {child.name}
        </option>
      ))}
    </optgroup>
  ))
}
