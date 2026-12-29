'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'

interface EmptyResultsProps {
  /** Defaults to the "try a different search" hint in the visitor's language. */
  message?: string
  actionHref?: string
  /** Defaults to "Clear filters" in the visitor's language. */
  actionLabel?: string
}

export function EmptyResults({ message, actionHref = '/products', actionLabel }: Readonly<EmptyResultsProps>) {
  const { catalog } = useT()
  return (
    <section className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-16 text-center">
      <h2 className="text-lg font-semibold">{catalog.noProducts}</h2>
      <p className="text-muted-foreground">{message ?? catalog.noProductsHint}</p>
      <Button asChild variant="outline">
        <Link href={actionHref}>{actionLabel ?? catalog.clearFilters}</Link>
      </Button>
    </section>
  )
}
