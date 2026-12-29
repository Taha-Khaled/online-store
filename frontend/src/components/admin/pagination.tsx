'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/client'

interface AdminPaginationProps {
  page: number
  totalPages: number
  /** The page's address with every other filter kept (list queries build it). */
  hrefFor: (page: number) => string
}

/** Previous / next links for admin lists. Hidden when there is one page. */
export function AdminPagination({ page, totalPages, hrefFor }: Readonly<AdminPaginationProps>) {
  const { t, format, number } = useI18n()
  if (totalPages <= 1) return null

  return (
    <nav aria-label={t.common.pagination} className="flex items-center justify-center gap-3">
      {page > 1 && (
        <Button asChild variant="outline">
          <Link href={hrefFor(page - 1)}>
            <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
            {t.common.previous}
          </Link>
        </Button>
      )}
      <p className="text-sm text-muted-foreground">{format(t.common.pageOf, { page: number(page), total: number(totalPages) })}</p>
      {page < totalPages && (
        <Button asChild variant="outline">
          <Link href={hrefFor(page + 1)}>
            {t.common.next}
            <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
          </Link>
        </Button>
      )}
    </nav>
  )
}
