import type { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Not allowed' }

/** Shown (status 403) when a logged-in user opens a page their role cannot use, e.g. a customer on /admin. */
export default function NotAllowedPage() {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">Not allowed</h1>
      <p className="text-muted-foreground">You don&apos;t have access to this page.</p>
      <Button asChild>
        <Link href="/">Go to the home page</Link>
      </Button>
    </section>
  )
}
