import type { Metadata } from 'next'
import Link from 'next/link'
import { RegisterForm } from '@/components/auth/register-form'
import { firstParam } from '@/lib/search-params'

export const metadata: Metadata = { title: 'Create an account' }

interface RegisterPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** `returnUrl` is passed on as-is; the Server Action only follows it when it is safe. */
export default async function RegisterPage({ searchParams }: Readonly<RegisterPageProps>) {
  const returnUrl = firstParam((await searchParams).returnUrl)
  const loginHref = returnUrl ? `/login?returnUrl=${encodeURIComponent(returnUrl)}` : '/login'

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 py-6">
      <h1 className="text-2xl font-semibold">Create an account</h1>
      <RegisterForm returnUrl={returnUrl} />
      <p className="text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href={loginHref} className="font-medium text-foreground underline">
          Log in
        </Link>
      </p>
    </section>
  )
}
