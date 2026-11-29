'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'

/** Shared body of the error and global-error pages: friendly text only, never error details. */
export function ErrorMessage({ retry }: Readonly<{ retry: () => void }>) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground">{GENERIC_ERROR_MESSAGE}</p>
      <div className="flex gap-3">
        <Button onClick={() => retry()}>Try again</Button>
        <Button asChild variant="outline">
          <Link href="/">Go to the home page</Link>
        </Button>
      </div>
    </section>
  )
}
