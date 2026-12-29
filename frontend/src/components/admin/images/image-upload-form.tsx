'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useRef, useState } from 'react'
import { NativeSelect } from '@/components/admin/native-select'
import type { PanelMessage } from '@/components/admin/variants/variants-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useT } from '@/i18n/client'
import type { AdminActionResult } from '@/lib/admin/action-result'
import { checkImageFile, IMAGE_ACCEPT } from '@/lib/admin/images/upload'
import { navigateTo } from '@/lib/browser/navigate'

interface ImageUploadFormProps {
  productId: number
  /** The colors the product has variants in: the only colors an image can belong to. */
  colors: { id: number; name: string }[]
  onResult: (message: PanelMessage | null) => void
}

type FieldErrors = Partial<Record<'file' | 'colorId', string>>

const SESSION_ENDED = 'sessionEnded'

const isJson = (response: Response) => response.headers.get('content-type')?.includes('application/json') ?? false

/**
 * Posts to the store's upload route (contracts/upload.md). The route sits under `/admin`, so an
 * ended session gets the proxy's redirect to login and a non-admin its HTML page: any redirected or
 * non-JSON answer, like `sessionEnded`, means "log in again" and is never parsed.
 */
async function postUpload(productId: number, body: FormData): Promise<AdminActionResult | typeof SESSION_ENDED> {
  const response = await fetch(`/admin/products/${productId}/images/upload`, { method: 'POST', body })
  if (response.redirected || !isJson(response)) return SESSION_ENDED
  const result = (await response.json()) as AdminActionResult
  return !result.ok && result.sessionEnded ? SESSION_ENDED : result
}

function fieldId(field: keyof FieldErrors) {
  return field === 'file' ? 'image-file' : 'image-color'
}

function FieldError({ field, errors }: Readonly<{ field: keyof FieldErrors; errors: FieldErrors }>) {
  const message = errors[field]
  if (!message) return null
  return (
    <p id={`${fieldId(field)}-error`} className="text-sm text-destructive">
      {message}
    </p>
  )
}

const describedBy = (field: keyof FieldErrors, errors: FieldErrors) => (errors[field] ? `${fieldId(field)}-error` : undefined)

/** One image at a time, with an optional color and "Make main" (spec FR-021, AC 4, AC 5). */
export function ImageUploadForm({ productId, colors, onResult }: Readonly<ImageUploadFormProps>) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const sending = useRef(false)
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const t = useT()
  const images = t.admin.images
  const m = images.upload

  const finish = (result: AdminActionResult | typeof SESSION_ENDED) => {
    if (result === SESSION_ENDED) {
      navigateTo(`/auth/session-ended?returnUrl=${encodeURIComponent(`/admin/products/${productId}`)}`)
      return
    }
    if (result.ok) {
      formRef.current?.reset()
      onResult({ kind: 'status', text: m.uploaded })
      router.refresh()
      return
    }
    const fieldErrors = { file: result.fieldErrors?.file, colorId: result.fieldErrors?.colorId }
    setErrors(fieldErrors)
    if (!fieldErrors.file && !fieldErrors.colorId) onResult({ kind: 'alert', text: result.message })
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (sending.current) return
    onResult(null)
    const data = new FormData(event.currentTarget)
    const file = fileRef.current?.files?.[0]
    const fileError = checkImageFile(file, images.validation)
    if (fileError) {
      setErrors({ file: fileError })
      return
    }
    data.set('file', file as File)
    setErrors({})
    sending.current = true
    setPending(true)
    try {
      finish(await postUpload(productId, data))
    } catch {
      onResult({ kind: 'alert', text: t.errors.generic })
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate aria-label={m.label} className="grid items-start gap-3 sm:grid-cols-4">
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor="image-file">{m.file}</Label>
        <Input
          ref={fileRef}
          id="image-file"
          name="file"
          type="file"
          accept={IMAGE_ACCEPT}
          aria-invalid={errors.file ? true : undefined}
          aria-describedby={describedBy('file', errors)}
        />
        <FieldError field="file" errors={errors} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="image-color">{m.color}</Label>
        <NativeSelect
          id="image-color"
          name="colorId"
          defaultValue=""
          aria-invalid={errors.colorId ? true : undefined}
          aria-describedby={describedBy('colorId', errors)}
        >
          <option value="">{images.noColor}</option>
          {colors.map((color) => (
            <option key={color.id} value={color.id}>
              {color.name}
            </option>
          ))}
        </NativeSelect>
        <FieldError field="colorId" errors={errors} />
      </div>
      <div className="flex flex-col gap-3 sm:mt-6">
        <div className="flex items-center gap-2">
          <input id="image-main" name="isMain" type="checkbox" value="true" className="size-4 accent-primary" />
          <Label htmlFor="image-main">{m.makeMain}</Label>
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? m.uploading : m.submit}
        </Button>
      </div>
    </form>
  )
}
