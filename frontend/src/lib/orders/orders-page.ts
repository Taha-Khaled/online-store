import { z } from 'zod'

// The page of "My orders" from the URL (specs/006-frontend-shopping/data-model.md "URL state",
// `page`). Pure. Anything that is not a whole number from 1 falls back to page 1.

const pageSchema = z.coerce.number().int().min(1).max(100_000).catch(1)

export function parseOrdersPage(value: string | undefined): number {
  return pageSchema.parse(value)
}

export function ordersPageHref(page: number): string {
  return page <= 1 ? '/account/orders' : `/account/orders?page=${page}`
}
