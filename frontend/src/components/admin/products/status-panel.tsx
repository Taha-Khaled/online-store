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
import type { AdminActionFailure } from '@/lib/admin/action-result'
import { setProductStatusAction } from '@/lib/admin/products/actions'

interface StatusPanelProps {
  productId: number
  productName: string
  isActive: boolean
}

type Message = { kind: 'status' | 'alert'; text: string; missing?: string }

/** "It has no variants and no images yet." for a `productNotReady` result (FR-014). */
export function missingText(missing: NonNullable<AdminActionFailure['missing']>): string | undefined {
  const parts = [missing.variants && 'no variants', missing.images && 'no images'].filter(Boolean)
  return parts.length > 0 ? `It has ${parts.join(' and ')} yet.` : undefined
}

/**
 * The product's status with Activate, or Deactivate after a confirmation that says it leaves the
 * store at once (spec FR-014, FR-015). The message stays after the page refreshes with the new status.
 */
export function StatusPanel({ productId, productName, isActive }: Readonly<StatusPanelProps>) {
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<Message | null>(null)

  const change = (active: boolean) => {
    setMessage(null)
    startTransition(async () => {
      const result = await setProductStatusAction({ productId, active })
      if (result.ok) {
        setMessage(result.notice ? { kind: 'status', text: result.notice } : null)
        return
      }
      setMessage({ kind: 'alert', text: result.message, missing: result.missing && missingText(result.missing) })
    })
  }

  return (
    <section aria-labelledby="product-status" className="flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="product-status" className="font-semibold">
          Status
        </h2>
        <Badge variant={isActive ? 'default' : 'outline'}>{isActive ? 'Active' : 'Inactive'}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {isActive ? 'Customers can find and buy this product.' : 'This product is hidden from the store.'}
      </p>
      {isActive ? (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="self-start" disabled={pending}>
              Deactivate
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Deactivate {productName}?</AlertDialogTitle>
              <AlertDialogDescription>
                It disappears from the store at once. Customers can&apos;t find or buy it until you activate it again.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it active</AlertDialogCancel>
              <AlertDialogAction onClick={() => change(false)}>Deactivate</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : (
        <Button className="self-start" disabled={pending} onClick={() => change(true)}>
          Activate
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
