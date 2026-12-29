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
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import { changeOrderStatusAction } from '@/lib/admin/orders/actions'
import { type OrderActionMessages, orderStatusActions } from '@/lib/admin/orders/status-actions'
import type { OrderStatus } from '@/lib/api/types'

interface StatusButtonsProps {
  orderId: number
  orderNumber: string
  allowedNextStatuses: OrderStatus[]
}

type Message = { kind: 'status' | 'alert'; text: string }

interface ConfirmButtonProps {
  label: string
  confirmation: string
  m: OrderActionMessages
  disabled: boolean
  onConfirm: () => void
}

function ConfirmButton({ label, confirmation, m, disabled, onConfirm }: Readonly<ConfirmButtonProps>) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" disabled={disabled}>
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.cancelTitle}</AlertDialogTitle>
          <AlertDialogDescription>{confirmation}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.keep}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {m.confirmCancel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * One button per status the API allows next (spec US5, research R9); none for Delivered or
 * Cancelled orders. The action revalidates the page, so the new status and its buttons appear; the
 * message stays after that refresh.
 */
export function StatusButtons({ orderId, orderNumber, allowedNextStatuses }: Readonly<StatusButtonsProps>) {
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<Message | null>(null)
  const m = useT().admin.orders.actions
  const actions = orderStatusActions(orderNumber, allowedNextStatuses, m)

  const change = (status: OrderStatus) => {
    setMessage(null)
    startTransition(async () => {
      const result = await changeOrderStatusAction({ orderId, status })
      if (result.ok) {
        setMessage(result.notice ? { kind: 'status', text: result.notice } : null)
        return
      }
      setMessage({ kind: 'alert', text: result.message })
    })
  }

  return (
    <section aria-labelledby="order-actions" className="flex flex-col gap-3">
      <h2 id="order-actions" className="text-lg font-semibold">
        {m.title}
      </h2>
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      {actions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{m.none}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) =>
            action.confirmation ? (
              <ConfirmButton
                key={action.status}
                label={action.label}
                confirmation={action.confirmation}
                m={m}
                disabled={pending}
                onConfirm={() => change(action.status)}
              />
            ) : (
              <Button key={action.status} disabled={pending} onClick={() => change(action.status)}>
                {action.label}
              </Button>
            ),
          )}
        </div>
      )}
    </section>
  )
}
