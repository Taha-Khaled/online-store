'use client'

import { Trash2 } from 'lucide-react'
import { useTransition } from 'react'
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
import { useI18n } from '@/i18n/client'
import { interpolateNodes } from '@/i18n/format'
import { deleteVariantAction } from '@/lib/admin/variants/actions'
import type { PanelMessage } from './variants-table'

interface DeleteVariantButtonProps {
  productId: number
  variantId: number
  /** "Black / M (MTS-001-BLK-M)". */
  variantLabel: string
  /** The panel shows the outcome, so it stays after the row is gone. */
  onResult: (message: PanelMessage | null) => void
}

/** Deletes a variant after a confirmation (spec FR-020): an ordered one can't be deleted. */
export function DeleteVariantButton({ productId, variantId, variantLabel, onResult }: Readonly<DeleteVariantButtonProps>) {
  const [pending, startTransition] = useTransition()
  const { t, format } = useI18n()
  const m = t.admin.variants.delete

  const remove = () => {
    onResult(null)
    startTransition(async () => {
      const result = await deleteVariantAction({ productId, variantId })
      if (!result.ok) onResult({ kind: 'alert', text: result.message })
      else onResult({ kind: 'status', text: result.notice ?? format(m.deleted, { variant: variantLabel }) })
    })
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={format(m.label, { variant: variantLabel })} disabled={pending}>
          <Trash2 aria-hidden="true" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{interpolateNodes(m.title, { variant: <bdi>{variantLabel}</bdi> })}</AlertDialogTitle>
          <AlertDialogDescription>{m.body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{m.keep}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={remove}>
            {m.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
