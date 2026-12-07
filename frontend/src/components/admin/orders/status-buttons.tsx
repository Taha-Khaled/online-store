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
import { changeOrderStatusAction } from '@/lib/admin/orders/actions'
import { orderStatusActions } from '@/lib/admin/orders/status-actions'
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
  disabled: boolean
  onConfirm: () => void
}

function ConfirmButton({ label, confirmation, disabled, onConfirm }: Readonly<ConfirmButtonProps>) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" disabled={disabled}>
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
          <AlertDialogDescription>{confirmation}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep order</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            Cancel order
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
  const actions = orderStatusActions(orderNumber, allowedNextStatuses)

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
        Actions
      </h2>
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      {actions.length === 0 ? (
        <p className="text-sm text-muted-foreground">No further status changes are possible.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) =>
            action.confirmation ? (
              <ConfirmButton
                key={action.status}
                label={action.label}
                confirmation={action.confirmation}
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
