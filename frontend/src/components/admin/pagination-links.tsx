'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/client'

interface PaginationLinksProps {
  page: number
  totalPages: number
  /** Unset on the first page. */
  previousHref?: string
  /** Unset on the last page. */
  nextHref?: string
}

/** The admin lists' previous / next links in the visitor's language (props a Server Component can pass). */
export function PaginationLinks({ page, totalPages, previousHref, nextHref }: Readonly<PaginationLinksProps>) {
  const { t, format, number } = useI18n()
  return (
    <nav aria-label={t.common.pagination} className="flex items-center justify-center gap-3">
      {previousHref && (
        <Button asChild variant="outline">
          <Link href={previousHref}>
            <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
            {t.common.previous}
          </Link>
        </Button>
      )}
      <p className="text-sm text-muted-foreground">{format(t.common.pageOf, { page: number(page), total: number(totalPages) })}</p>
      {nextHref && (
        <Button asChild variant="outline">
          <Link href={nextHref}>
            {t.common.next}
            <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
          </Link>
        </Button>
      )}
    </nav>
  )
}
