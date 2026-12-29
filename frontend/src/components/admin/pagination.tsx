import { PaginationLinks } from './pagination-links'

interface AdminPaginationProps {
  page: number
  totalPages: number
  /** The page's address with every other filter kept (list queries build it). */
  hrefFor: (page: number) => string
}

/**
 * Previous / next links for admin lists. Hidden when there is one page. Runs where the list page
 * runs (a Server Component), so only the two addresses, never `hrefFor`, reach the browser.
 */
export function AdminPagination({ page, totalPages, hrefFor }: Readonly<AdminPaginationProps>) {
  if (totalPages <= 1) return null
  return (
    <PaginationLinks
      page={page}
      totalPages={totalPages}
      previousHref={page > 1 ? hrefFor(page - 1) : undefined}
      nextHref={page < totalPages ? hrefFor(page + 1) : undefined}
    />
  )
}
