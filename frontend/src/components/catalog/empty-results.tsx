import Link from 'next/link'
import { Button } from '@/components/ui/button'

interface EmptyResultsProps {
  message?: string
  actionHref?: string
  actionLabel?: string
}

export function EmptyResults({
  message = 'Try a different search or fewer filters.',
  actionHref = '/products',
  actionLabel = 'Clear filters',
}: Readonly<EmptyResultsProps>) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-16 text-center">
      <h2 className="text-lg font-semibold">No products found</h2>
      <p className="text-muted-foreground">{message}</p>
      <Button asChild variant="outline">
        <Link href={actionHref}>{actionLabel}</Link>
      </Button>
    </section>
  )
}
