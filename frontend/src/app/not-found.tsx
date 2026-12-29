import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { getI18n } from '@/i18n/server'

export default async function NotFound() {
  const { t } = await getI18n()
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">{t.errorPage.notFoundTitle}</h1>
      <p className="text-muted-foreground">{t.errorPage.notFoundBody}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/products">{t.errorPage.browseProducts}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">{t.common.goHome}</Link>
        </Button>
      </div>
    </section>
  )
}
