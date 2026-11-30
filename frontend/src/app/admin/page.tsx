import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'

export const metadata: Metadata = { title: 'Admin' }

/**
 * Placeholder for the admin area (built out in 007). The proxy already guards /admin; the page
 * checks again so it never renders for anyone but an admin.
 */
export default async function AdminPage() {
  const session = await getSession()
  if (!session) redirect(`/login?returnUrl=${encodeURIComponent('/admin')}`)
  if (session.user.role !== 'Admin') redirect('/not-allowed')

  return (
    <section className="mx-auto flex max-w-lg flex-col gap-3 py-6">
      <h1 className="text-2xl font-semibold">Admin area</h1>
      <p className="text-muted-foreground">Welcome, {session.user.fullName}. The admin tools are coming soon.</p>
    </section>
  )
}
