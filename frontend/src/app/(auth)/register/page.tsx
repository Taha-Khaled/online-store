import type { Metadata } from 'next'
import Link from 'next/link'
import { RegisterForm } from '@/components/auth/register-form'
import { getI18n } from '@/i18n/server'
import { firstParam } from '@/lib/search-params'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.auth.createAccount }
}

interface RegisterPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** `returnUrl` is passed on as-is; the Server Action only follows it when it is safe. */
export default async function RegisterPage({ searchParams }: Readonly<RegisterPageProps>) {
  const [params, { t }] = await Promise.all([searchParams, getI18n()])
  const returnUrl = firstParam(params.returnUrl)
  const loginHref = returnUrl ? `/login?returnUrl=${encodeURIComponent(returnUrl)}` : '/login'

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 py-6">
      <h1 className="text-2xl font-semibold">{t.auth.createAccount}</h1>
      <RegisterForm returnUrl={returnUrl} />
      <p className="text-sm text-muted-foreground">
        {t.auth.haveAccount}{' '}
        <Link href={loginHref} className="font-medium text-foreground underline">
          {t.auth.logIn}
        </Link>
      </p>
    </section>
  )
}
