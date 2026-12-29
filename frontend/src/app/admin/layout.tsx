import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { AdminNav } from '@/components/admin/admin-nav'
import { getI18n } from '@/i18n/server'
import { getSession } from '@/lib/auth/session'

/**
 * The admin area (spec FR-001, FR-002; research R13). The proxy already guards `/admin` (005 route
 * rules); the layout checks again so nothing here ever renders for anyone but an admin. The 005 site
 * header stays above it with the account menu; this adds the admin navigation.
 */
export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const session = await getSession()
  if (!session) redirect(`/login?returnUrl=${encodeURIComponent('/admin')}`)
  if (session.user.role !== 'Admin') redirect('/not-allowed')
  const { t } = await getI18n()

  return (
    <div className="grid gap-6 md:grid-cols-[12rem_1fr]">
      <aside className="flex flex-col gap-3 md:border-e md:pe-4">
        <h2 className="px-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">{t.admin.area}</h2>
        <AdminNav />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  )
}
