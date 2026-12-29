'use client'

import { type FormEvent, useMemo, useState, useTransition } from 'react'
import type { PanelMessage } from '@/components/admin/variants/variants-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/i18n/client'
import { interpolateNodes } from '@/i18n/format'
import { renameCategoryAction } from '@/lib/admin/categories/actions'
import { createCategoryNameSchema } from '@/lib/admin/categories/schema'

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
  const { t, format } = useI18n()
  const m = t.admin.categories.rename
  const categoryNameSchema = useMemo(() => createCategoryNameSchema(t.admin.categories.validation), [t.admin.categories.validation])
  const label = format(m.label, { name })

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
        onResult({ kind: 'status', text: result.notice ?? format(m.renamed, { name: parsed.data }) })
        setOpen(false)
        return
      }
      if (result.fieldErrors?.name) setError(result.fieldErrors.name)
      else onResult({ kind: 'alert', text: result.message })
    })
  }

  if (!open) {
    return (
      <Button variant="outline" size="sm" aria-label={label} onClick={() => setOpen(true)}>
        {m.open}
      </Button>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label={label} className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={inputId}
          className="w-48"
          aria-label={format(m.newName, { name })}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error ${inputId}-note` : `${inputId}-note`}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <Button type="submit" size="sm" disabled={pending}>
          {m.save}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={close}>
          {m.cancel}
        </Button>
      </div>
      {error && (
        <p id={`${inputId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p id={`${inputId}-note`} className="text-sm text-muted-foreground">
        {interpolateNodes(m.slugStays, { slug: <bdi>{slug}</bdi> })}
      </p>
    </form>
  )
}
