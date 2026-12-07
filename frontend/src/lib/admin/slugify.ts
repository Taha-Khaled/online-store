// The slug preview (specs/007-frontend-admin/research.md R10), mirroring the backend's
// `SlugRules.FromName` and `ForChildCategory` so the preview matches what the API will save. The API
// stays the authority; the saved slug is what the page shows afterwards. Pure.

export const MAX_SLUG_LENGTH = 200

/** Product slugs taken by fixed public routes (`/api/products/filters`). */
export const RESERVED_PRODUCT_SLUGS: readonly string[] = ['filters']

const SLUG_CHARACTER = /^[a-z0-9]$/
const SLUG_FORM = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Accents dropped, lowercased, every run of other characters becomes one hyphen, no leading or
 * trailing hyphen. Empty when the name has no letters or digits.
 */
export function slugify(name: string): string {
  let slug = ''
  let pendingHyphen = false
  for (const character of name.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase()) {
    if (!SLUG_CHARACTER.test(character)) {
      pendingHyphen = slug.length > 0
      continue
    }
    if (pendingHyphen) slug += '-'
    pendingHyphen = false
    slug += character
  }
  return slug
}

/** A child category's slug: the parent's slug, a hyphen, then the child's name (`men-hoodies`). */
export function childCategorySlug(parentSlug: string, name: string): string {
  const child = slugify(name)
  return child.length === 0 ? '' : `${parentSlug}-${child}`
}

/** True when a typed slug is already in slug form and at most 200 characters. */
export function isSlug(value: string): boolean {
  return value.length <= MAX_SLUG_LENGTH && SLUG_FORM.test(value)
}
