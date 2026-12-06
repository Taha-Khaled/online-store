'use client'

import { Trash2 } from 'lucide-react'
import Image from 'next/image'
import { type FormEvent, useState, useTransition } from 'react'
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
import type { AdminActionResult } from '@/lib/admin/action-result'
import { deleteImageAction, updateImageAction } from '@/lib/admin/images/actions'
import { displayOrderSchema, MAX_DISPLAY_ORDER } from '@/lib/admin/images/schema'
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

  const makeMain = () => run(() => updateImageAction({ productId, imageId: image.id, isMain: true }), () => `${label} is now the main image.`)

  const saveOrder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = displayOrderSchema.safeParse(order.trim() === '' ? Number.NaN : Number(order))
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    run(() => updateImageAction({ productId, imageId: image.id, displayOrder: parsed.data }), () => `Display order for ${label} saved: ${parsed.data}.`)
  }

  const remove = () => run(() => deleteImageAction({ productId, imageId: image.id }), (notice) => notice ?? `${label} deleted.`)

  return (
    <li className="flex flex-col gap-2 rounded-lg border p-2" aria-label={label}>
      <div className="relative aspect-square overflow-hidden rounded-md bg-muted">
        <Image src={image.src} alt={image.alt} fill sizes="(min-width: 768px) 200px, 50vw" className="object-cover" />
        {image.isMain && <Badge className="absolute top-2 left-2">Main</Badge>}
      </div>
      <form onSubmit={saveOrder} noValidate className="flex items-center gap-2" aria-label={`Display order for ${label}`}>
        <Input
          id={orderId}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_DISPLAY_ORDER}
          step={1}
          className="w-20"
          aria-label={`Display order for ${label}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${orderId}-error` : undefined}
          value={order}
          onChange={(event) => setOrder(event.target.value)}
        />
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          Save
        </Button>
      </form>
      {error && (
        <p id={`${orderId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        {image.isMain ? (
          <span className="text-sm text-muted-foreground">Main image</span>
        ) : (
          <Button variant="outline" size="sm" disabled={pending} onClick={makeMain} aria-label={`Make ${label} main`}>
            Make main
          </Button>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Delete ${label}`} disabled={pending}>
              <Trash2 aria-hidden="true" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete {label}?</AlertDialogTitle>
              <AlertDialogDescription>
                This can&apos;t be undone. Deleting the last image of an active product takes it out of the store.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep image</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={remove}>
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  )
}
