import type { Metadata } from 'next'
import Link from 'next/link'
import { LoginForm } from '@/components/auth/login-form'

export const metadata: Metadata = { title: 'Log in' }

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/** `returnUrl` is passed on as-is; the Server Action only follows it when it is safe. */
export default async function LoginPage({ searchParams }: Readonly<LoginPageProps>) {
  const returnUrl = firstValue((await searchParams).returnUrl)
  const registerHref = returnUrl ? `/register?returnUrl=${encodeURIComponent(returnUrl)}` : '/register'

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 py-6">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <LoginForm returnUrl={returnUrl} />
      <p className="text-sm text-muted-foreground">
        New here?{' '}
        <Link href={registerHref} className="font-medium text-foreground underline">
          Create an account
        </Link>
      </p>
    </section>
  )
}
