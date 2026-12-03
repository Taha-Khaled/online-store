import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

interface AdminPaginationProps {
  page: number
  totalPages: number
  /** The page's address with every other filter kept (list queries build it). */
  hrefFor: (page: number) => string
}

/** Previous / next links for admin lists, rendered on the server. Hidden when there is one page. */
export function AdminPagination({ page, totalPages, hrefFor }: Readonly<AdminPaginationProps>) {
  if (totalPages <= 1) return null

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-3">
      {page > 1 && (
        <Button asChild variant="outline">
          <Link href={hrefFor(page - 1)}>
            <ChevronLeft aria-hidden="true" />
            Previous
          </Link>
        </Button>
      )}
      <p className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
      </p>
      {page < totalPages && (
        <Button asChild variant="outline">
          <Link href={hrefFor(page + 1)}>
            Next
            <ChevronRight aria-hidden="true" />
          </Link>
        </Button>
      )}
    </nav>
  )
}
