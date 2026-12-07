'use client'

import { type FormEvent, useState, useTransition } from 'react'
import type { PanelMessage } from '@/components/admin/variants/variants-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { renameCategoryAction } from '@/lib/admin/categories/actions'
import { categoryNameSchema } from '@/lib/admin/categories/schema'

interface RenameCategoryProps {
  categoryId: number
  name: string
  slug: string
  onResult: (message: PanelMessage | null) => void
}

/** Renames a category in place; the slug stays, and the form says so (spec FR-025). */
export function RenameCategory({ categoryId, name, slug, onResult }: Readonly<RenameCategoryProps>) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(name)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const inputId = `category-rename-${categoryId}`

  const close = () => {
    setOpen(false)
    setValue(name)
    setError(null)
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = categoryNameSchema.safeParse(value)
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    setError(null)
    onResult(null)
    startTransition(async () => {
      const result = await renameCategoryAction({ categoryId, name: parsed.data })
      if (result.ok) {
        onResult({ kind: 'status', text: result.notice ?? `Renamed to ${parsed.data}.` })
        setOpen(false)
        return
      }
      if (result.fieldErrors?.name) setError(result.fieldErrors.name)
      else onResult({ kind: 'alert', text: result.message })
    })
  }

  if (!open) {
    return (
      <Button variant="outline" size="sm" aria-label={`Rename ${name}`} onClick={() => setOpen(true)}>
        Rename
      </Button>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label={`Rename ${name}`} className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={inputId}
          className="w-48"
          aria-label={`New name for ${name}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error ${inputId}-note` : `${inputId}-note`}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <Button type="submit" size="sm" disabled={pending}>
          Save
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={close}>
          Cancel
        </Button>
      </div>
      {error && (
        <p id={`${inputId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p id={`${inputId}-note`} className="text-sm text-muted-foreground">
        The slug stays {slug}.
      </p>
    </form>
  )
}
