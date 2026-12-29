'use client'

import { useState, useTransition } from 'react'
import { Notice } from '@/components/admin/notice'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import { adminEn } from '@/i18n/dictionaries/admin-en'
import { interpolateNodes } from '@/i18n/format'
import type { AdminActionFailure } from '@/lib/admin/action-result'
import { setProductStatusAction } from '@/lib/admin/products/actions'

interface StatusPanelProps {
  productId: number
  productName: string
  isActive: boolean
}

type StatusMessages = typeof adminEn.products.status

type Message = { kind: 'status' | 'alert'; text: string; missing?: string }

/** "It has no variants and no images yet." for a `productNotReady` result (FR-014). */
export function missingText(
  missing: NonNullable<AdminActionFailure['missing']>,
  m: StatusMessages = adminEn.products.status,
): string | undefined {
  if (missing.variants && missing.images) return m.missingBoth
  if (missing.variants) return m.missingVariants
  if (missing.images) return m.missingImages
  return undefined
}

/**
 * The product's status with Activate, or Deactivate after a confirmation that says it leaves the
 * store at once (spec FR-014, FR-015). The message stays after the page refreshes with the new status.
 */
export function StatusPanel({ productId, productName, isActive }: Readonly<StatusPanelProps>) {
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<Message | null>(null)
  const products = useT().admin.products
  const m = products.status

  const change = (active: boolean) => {
    setMessage(null)
    startTransition(async () => {
      const result = await setProductStatusAction({ productId, active })
      if (result.ok) {
        setMessage(result.notice ? { kind: 'status', text: result.notice } : null)
        return
      }
      setMessage({ kind: 'alert', text: result.message, missing: result.missing && missingText(result.missing, m) })
    })
  }

  return (
    <section aria-labelledby="product-status" className="flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="product-status" className="font-semibold">
          {m.title}
        </h2>
        <Badge variant={isActive ? 'default' : 'outline'}>{isActive ? products.active : products.inactive}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">{isActive ? m.activeHint : m.inactiveHint}</p>
      {isActive ? (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="self-start" disabled={pending}>
              {m.deactivate}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{interpolateNodes(m.deactivateTitle, { name: <bdi>{productName}</bdi> })}</AlertDialogTitle>
              <AlertDialogDescription>{m.deactivateBody}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{m.keepActive}</AlertDialogCancel>
              <AlertDialogAction onClick={() => change(false)}>{m.deactivate}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : (
        <Button className="self-start" disabled={pending} onClick={() => change(true)}>
          {m.activate}
        </Button>
      )}
      {message && (
        <Notice kind={message.kind}>
          {message.text}
          {message.missing && ` ${message.missing}`}
        </Notice>
      )}
    </section>
  )
}
