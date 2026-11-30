import { LogOut, UserRound } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import type { AuthUser } from '@/lib/api/types'
import { logoutAction } from '@/lib/auth/actions'

/** Only what the header shows; tokens never reach this component (contracts/session.md). */
export type AccountMenuUser = Pick<AuthUser, 'fullName' | 'role'>

/** Visitor: log in / register. Logged in: the user's name (to their area) and a log-out form. */
export function AccountMenu({ user }: Readonly<{ user: AccountMenuUser | null }>) {
  if (!user) {
    return (
      <nav aria-label="Account" className="flex items-center gap-1">
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">Log in</Link>
        </Button>
        <Button asChild size="sm">
          <Link href="/register">Register</Link>
        </Button>
      </nav>
    )
  }

  const areaHref = user.role === 'Admin' ? '/admin' : '/account'

  return (
    <nav aria-label="Account" className="flex items-center gap-1">
      <Button asChild variant="ghost" size="sm" className="max-w-40">
        <Link href={areaHref}>
          <UserRound aria-hidden="true" />
          <span className="truncate">{user.fullName}</span>
        </Link>
      </Button>
      <form action={logoutAction}>
        <Button type="submit" variant="ghost" size="sm">
          <LogOut aria-hidden="true" />
          Log out
        </Button>
      </form>
    </nav>
  )
}
