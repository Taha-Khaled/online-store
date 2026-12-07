import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface NoticeProps {
  /** `status` for news (e.g. "the product was deactivated"), `alert` for errors. */
  kind: 'status' | 'alert'
  children: ReactNode
  className?: string
}

/** A message for the admin area, announced to screen readers. Renders nothing without content. */
export function Notice({ kind, children, className }: Readonly<NoticeProps>) {
  if (children === null || children === undefined || children === '') return null
  return (
    <p
      role={kind}
      className={cn(
        'rounded-md border px-3 py-2 text-sm',
        kind === 'alert' ? 'border-destructive/40 bg-destructive/10 text-destructive' : 'bg-muted',
        className,
      )}
    >
      {children}
    </p>
  )
}
