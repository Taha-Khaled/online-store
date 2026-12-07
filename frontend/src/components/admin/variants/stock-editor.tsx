'use client'

import { type FormEvent, useRef, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { updateStockAction } from '@/lib/admin/variants/actions'
import { MAX_STOCK, stockSchema } from '@/lib/admin/variants/schema'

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

  const save = (wanted: number, withVersion: string) => {
    if (saving.current) return
    saving.current = true
    setError(null)
    startTransition(async () => {
      try {
        const result = await updateStockAction({ productId, variantId, stock: wanted, version: withVersion })
        if (result.ok) {
          setConflict(null)
          onSaved(`Stock for ${variantLabel} saved: ${wanted}.`)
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
      <form onSubmit={onSubmit} noValidate className="flex items-center gap-2" aria-label={`Stock for ${variantLabel}`}>
        <Input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={0}
          max={MAX_STOCK}
          step={1}
          className="w-24"
          aria-label={`Stock for ${variantLabel}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={conflict !== null}
        />
        <Button type="submit" variant="outline" size="sm" disabled={pending || conflict !== null}>
          Save
        </Button>
      </form>
      {error && (
        <p id={`${inputId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {conflict && (
        <div role="alert" className="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm">
          <p>Stock changed to {conflict.currentStock} since you opened this page.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={pending} onClick={() => save(conflict.wanted, token)}>
              Apply {conflict.wanted} anyway
            </Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => keep(conflict.currentStock)}>
              Keep {conflict.currentStock}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
