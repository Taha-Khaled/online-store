'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'

/** Shared body of the error and global-error pages: friendly text only, never error details. */
export function ErrorMessage({ retry }: Readonly<{ retry: () => void }>) {
  const t = useT()
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">{t.errorPage.title}</h1>
      <p className="text-muted-foreground">{t.errors.generic}</p>
      <div className="flex gap-3">
        <Button onClick={() => retry()}>{t.common.tryAgain}</Button>
        <Button asChild variant="outline">
          <Link href="/">{t.common.goHome}</Link>
        </Button>
      </div>
    </section>
  )
}
