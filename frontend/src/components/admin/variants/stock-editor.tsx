'use client'

import { type FormEvent, useMemo, useRef, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/i18n/client'
import { updateStockAction } from '@/lib/admin/variants/actions'
import { createStockSchema, MAX_STOCK } from '@/lib/admin/variants/schema'

interface StockEditorProps {
  productId: number
  variantId: number
  /** "Black / M", for the field's accessible name. */
  variantLabel: string
  stock: number
  /** The version the page loaded. */
  version: string
  /** Tells the variants panel what happened (e.g. "Stock saved."). */
  onSaved: (text: string) => void
}

interface Conflict {
  /** The stock now, after the sale that happened meanwhile. */
  currentStock: number
  /** The admin's number, still not saved. */
  wanted: number
}

/**
 * The exact stock of one variant (spec FR-019, research R8, SC-003). Saving sends the version the
 * page loaded. When a sale changed the stock meanwhile, nothing is saved: the editor shows the
 * current stock and offers **Apply N anyway** (the same save with the new version) or **Keep X**
 * (drop the admin's number). A further change repeats the same choice. Nothing is retried by itself.
 */
export function StockEditor({ productId, variantId, variantLabel, stock, version, onSaved }: Readonly<StockEditorProps>) {
  const [value, setValue] = useState(String(stock))
  const [token, setToken] = useState(version)
  const [conflict, setConflict] = useState<Conflict | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const saving = useRef(false)
  const inputId = `stock-${variantId}`
  const { t, format, number } = useI18n()
  const variants = t.admin.variants
  const m = variants.stock
  const stockSchema = useMemo(() => createStockSchema(variants.validation), [variants.validation])
  const label = format(m.label, { variant: variantLabel })

  const save = (wanted: number, withVersion: string) => {
    if (saving.current) return
    saving.current = true
    setError(null)
    startTransition(async () => {
      try {
        const result = await updateStockAction({ productId, variantId, stock: wanted, version: withVersion })
        if (result.ok) {
          setConflict(null)
          onSaved(format(m.saved, { variant: variantLabel, stock: number(wanted) }))
          return
        }
        if (result.conflict) {
          setToken(result.conflict.version)
          setConflict({ currentStock: result.conflict.currentStock, wanted })
          return
        }
        setConflict(null)
        setError(result.fieldErrors?.stock ?? result.message)
      } finally {
        saving.current = false
      }
    })
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = stockSchema.safeParse(value.trim() === '' ? Number.NaN : Number(value))
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    save(parsed.data, token)
  }

  const keep = (current: number) => {
    setValue(String(current))
    setConflict(null)
  }

  return (
    <div className="flex flex-col gap-2">
      <form onSubmit={onSubmit} noValidate className="flex items-center gap-2" aria-label={label}>
        <Input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={0}
          max={MAX_STOCK}
          step={1}
          className="w-24"
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={conflict !== null}
        />
        <Button type="submit" variant="outline" size="sm" disabled={pending || conflict !== null}>
          {m.save}
        </Button>
      </form>
      {error && (
        <p id={`${inputId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {conflict && (
        <div role="alert" className="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm">
          <p>{format(m.changed, { stock: number(conflict.currentStock) })}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={pending} onClick={() => save(conflict.wanted, token)}>
              {format(m.applyAnyway, { stock: number(conflict.wanted) })}
            </Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => keep(conflict.currentStock)}>
              {format(m.keep, { stock: number(conflict.currentStock) })}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
