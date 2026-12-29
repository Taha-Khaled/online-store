import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { getI18n } from '@/i18n/server'
import { me } from '@/lib/api/auth'
import { isApiError } from '@/lib/api/errors'
import type { AuthUser } from '@/lib/api/types'
import { getSession } from '@/lib/auth/session'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.account.title }
}

const RETURN_HERE = encodeURIComponent('/account')

/**
 * The current user from the API. A 401 means the session is no longer valid: the session-ended
 * handler clears the cookies first, so the login page cannot bounce the user back here.
 */
async function loadUser(): Promise<AuthUser> {
  try {
    return await me()
  } catch (error) {
    if (isApiError(error) && error.status === 401) redirect(`/auth/session-ended?returnUrl=${RETURN_HERE}`)
    throw error
  }
}

export default async function AccountPage() {
  if (!(await getSession())) redirect(`/login?returnUrl=${RETURN_HERE}`)
  const [user, { t }] = await Promise.all([loadUser(), getI18n()])

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-6 py-6">
      <h1 className="text-2xl font-semibold">{t.account.title}</h1>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 rounded-lg border p-5">
        <dt className="text-muted-foreground">{t.account.name}</dt>
        <dd className="font-medium">
          <bdi>{user.fullName}</bdi>
        </dd>
        <dt className="text-muted-foreground">{t.account.email}</dt>
        <dd className="font-medium break-all">
          <bdi>{user.email}</bdi>
        </dd>
      </dl>
      <Button asChild variant="outline" className="self-start">
        <Link href="/account/orders">{t.account.myOrders}</Link>
      </Button>
    </section>
  )
}
