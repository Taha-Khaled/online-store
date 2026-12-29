import type { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { getI18n } from '@/i18n/server'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.errorPage.notAllowedTitle }
}

/** Shown (status 403) when a logged-in user opens a page their role cannot use, e.g. a customer on /admin. */
export default async function NotAllowedPage() {
  const { t } = await getI18n()
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">{t.errorPage.notAllowedTitle}</h1>
      <p className="text-muted-foreground">{t.errorPage.notAllowedBody}</p>
      <Button asChild>
        <Link href="/">{t.common.goHome}</Link>
      </Button>
    </section>
  )
}
