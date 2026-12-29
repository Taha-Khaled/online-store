'use client'

import { Trash2 } from 'lucide-react'
import Image from 'next/image'
import { type FormEvent, useMemo, useState, useTransition } from 'react'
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
import { Input } from '@/components/ui/input'
import { useI18n } from '@/i18n/client'
import { interpolateNodes } from '@/i18n/format'
import type { AdminActionResult } from '@/lib/admin/action-result'
import { deleteImageAction, updateImageAction } from '@/lib/admin/images/actions'
import { createDisplayOrderSchema, MAX_DISPLAY_ORDER } from '@/lib/admin/images/schema'
import type { PanelMessage } from '@/components/admin/variants/variants-table'

export interface ImageCardImage {
  id: number
  /** Absolute: the page resolves it with the images base URL. */
  src: string
  alt: string
  displayOrder: number
  isMain: boolean
}

interface ImageCardProps {
  productId: number
  image: ImageCardImage
  /** "Black image 2", for accessible names and messages. */
  label: string
  /** The images panel shows the outcome, so it stays after the page refreshes. */
  onResult: (message: PanelMessage | null) => void
}

/** One image with its main badge and display order: Make main, change the order, delete (FR-021). */
export function ImageCard({ productId, image, label, onResult }: Readonly<ImageCardProps>) {
  const [order, setOrder] = useState(String(image.displayOrder))
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const orderId = `image-order-${image.id}`
  const { t, format, number } = useI18n()
  const m = t.admin.images
  const displayOrderSchema = useMemo(() => createDisplayOrderSchema(m.validation), [m.validation])
  const orderLabel = format(m.order, { image: label })

  const run = (action: () => Promise<AdminActionResult>, success: (notice?: string) => string) => {
    onResult(null)
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (result.ok) {
        onResult({ kind: 'status', text: success(result.notice) })
        return
      }
      if (result.fieldErrors?.displayOrder) setError(result.fieldErrors.displayOrder)
      else onResult({ kind: 'alert', text: result.message })
    })
  }

  const makeMain = () => run(() => updateImageAction({ productId, imageId: image.id, isMain: true }), () => format(m.nowMain, { image: label }))

  const saveOrder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = displayOrderSchema.safeParse(order.trim() === '' ? Number.NaN : Number(order))
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    run(() => updateImageAction({ productId, imageId: image.id, displayOrder: parsed.data }), () => format(m.orderSaved, { image: label, order: number(parsed.data) }))
  }

  const remove = () => run(() => deleteImageAction({ productId, imageId: image.id }), (notice) => notice ?? format(m.delete.deleted, { image: label }))

  return (
    <li className="flex flex-col gap-2 rounded-lg border p-2" aria-label={label}>
      <div className="relative aspect-square overflow-hidden rounded-md bg-muted">
        <Image src={image.src} alt={image.alt} fill sizes="(min-width: 768px) 200px, 50vw" className="object-cover" />
        {image.isMain && <Badge className="absolute top-2 start-2">{m.main}</Badge>}
      </div>
      <form onSubmit={saveOrder} noValidate className="flex items-center gap-2" aria-label={orderLabel}>
        <Input
          id={orderId}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_DISPLAY_ORDER}
          step={1}
          className="w-20"
          aria-label={orderLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${orderId}-error` : undefined}
          value={order}
          onChange={(event) => setOrder(event.target.value)}
        />
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {m.save}
        </Button>
      </form>
      {error && (
        <p id={`${orderId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        {image.isMain ? (
          <span className="text-sm text-muted-foreground">{m.mainImage}</span>
        ) : (
          <Button variant="outline" size="sm" disabled={pending} onClick={makeMain} aria-label={format(m.makeMainOf, { image: label })}>
            {m.makeMain}
          </Button>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={format(m.delete.label, { image: label })} disabled={pending}>
              <Trash2 aria-hidden="true" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{interpolateNodes(m.delete.title, { image: <bdi>{label}</bdi> })}</AlertDialogTitle>
              <AlertDialogDescription>{m.delete.body}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{m.delete.keep}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={remove}>
                {m.delete.confirm}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  )
}
