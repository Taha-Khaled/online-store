'use client'

import { Store } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

interface AdminLink {
  href: string
  label: string
  /** Only the exact path is current (the dashboard would otherwise match every admin page). */
  exact?: boolean
}

const LINKS: readonly AdminLink[] = [
  { href: '/admin', label: 'Dashboard', exact: true },
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/orders', label: 'Orders' },
]

function isCurrent(pathname: string, link: AdminLink): boolean {
  if (link.exact) return pathname === link.href
  return pathname === link.href || pathname.startsWith(`${link.href}/`)
}

/** The admin area's navigation (spec FR-002): a column on wide screens, a row that wraps on phones. */
export function AdminNav() {
  const pathname = usePathname() ?? ''

  return (
    <nav aria-label="Admin" className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-1 md:flex-col">
        {LINKS.map((link) => {
          const current = isCurrent(pathname, link)
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'block rounded-md px-3 py-2 text-sm hover:bg-muted',
                  current && 'bg-muted font-semibold',
                )}
              >
                {link.label}
              </Link>
            </li>
          )
        })}
      </ul>
      <Link href="/" className="flex items-center gap-2 px-3 text-sm text-muted-foreground hover:text-foreground">
        <Store aria-hidden="true" className="size-4" />
        View store
      </Link>
    </nav>
  )
}
