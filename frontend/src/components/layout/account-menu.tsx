'use client'

import { LogOut, UserRound } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import type { AuthUser } from '@/lib/api/types'
import { logoutAction } from '@/lib/auth/actions'

/** Only what the header shows; tokens never reach this component (contracts/session.md). */
export type AccountMenuUser = Pick<AuthUser, 'fullName' | 'role'>

/** Visitor: log in / register. Logged in: the user's name (to their area) and a log-out form. */
export function AccountMenu({ user }: Readonly<{ user: AccountMenuUser | null }>) {
  const { header } = useT()

  if (!user) {
    return (
      <nav aria-label={header.account} className="flex items-center gap-1">
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">{header.logIn}</Link>
        </Button>
        <Button asChild size="sm">
          <Link href="/register">{header.register}</Link>
        </Button>
      </nav>
    )
  }

  const areaHref = user.role === 'Admin' ? '/admin' : '/account'

  return (
    <nav aria-label={header.account} className="flex items-center gap-1">
      <Button asChild variant="ghost" size="sm" className="max-w-40">
        <Link href={areaHref}>
          <UserRound aria-hidden="true" />
          <bdi className="truncate">{user.fullName}</bdi>
        </Link>
      </Button>
      <form action={logoutAction}>
        <Button type="submit" variant="ghost" size="sm">
          <LogOut aria-hidden="true" className="rtl:rotate-180" />
          {header.logOut}
        </Button>
      </form>
    </nav>
  )
}
