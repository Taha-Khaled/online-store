'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { type ComponentProps, type FormEvent, useMemo, useRef, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { FormField } from '@/components/auth/form-field'
import { NativeSelect } from '@/components/admin/native-select'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useT } from '@/i18n/client'
import { interpolate } from '@/i18n/format'
import { addVariantAction } from '@/lib/admin/variants/actions'
import { createNewVariantSchema, NEW_VARIANT_FIELDS, type NewVariantValues } from '@/lib/admin/variants/schema'
import type { Lookups } from '@/lib/api/admin/types'
import type { PanelMessage } from './variants-table'

interface AddVariantFormProps {
  productId: number
  colors: Lookups['colors']
  sizes: Lookups['sizes']
  onResult: (message: PanelMessage | null) => void
}

function SelectField({ id, label, error, children, ...props }: Readonly<{ id: string; label: string; error?: string } & ComponentProps<'select'>>) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} {...props}>
        {children}
      </NativeSelect>
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

/** A new color and size with its starting stock, from the lookups (spec FR-018). */
export function AddVariantForm({ productId, colors, sizes, onResult }: Readonly<AddVariantFormProps>) {
  const [pending, startTransition] = useTransition()
  const submitting = useRef(false)
  const variants = useT().admin.variants
  const m = variants.add
  const schema = useMemo(() => createNewVariantSchema(variants.validation), [variants.validation])
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<NewVariantValues>({ resolver: zodResolver(schema) })

  const add = (values: NewVariantValues) => {
    if (submitting.current) return
    submitting.current = true
    onResult(null)
    startTransition(async () => {
      try {
        const result = await addVariantAction({ productId, ...values })
        if (result.ok) {
          const color = colors.find((c) => c.id === values.colorId)?.name
          const size = sizes.find((s) => s.id === values.sizeId)?.name
          onResult({ kind: 'status', text: interpolate(m.added, { variant: `${color} / ${size}` }) })
          reset()
          return
        }
        for (const field of NEW_VARIANT_FIELDS) {
          const message = result.fieldErrors?.[field]
          if (message) setError(field, { message })
        }
        onResult({ kind: 'alert', text: result.message })
      } finally {
        submitting.current = false
      }
    })
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => handleSubmit(add)(event)

  return (
    <form onSubmit={onSubmit} noValidate aria-label={m.label} className="grid items-start gap-3 sm:grid-cols-4">
      <SelectField id="variant-color" label={m.color} error={errors.colorId?.message} {...register('colorId', { valueAsNumber: true })}>
        <option value="">{m.chooseColor}</option>
        {colors.map((color) => (
          <option key={color.id} value={color.id}>
            {color.name}
          </option>
        ))}
      </SelectField>
      <SelectField id="variant-size" label={m.size} error={errors.sizeId?.message} {...register('sizeId', { valueAsNumber: true })}>
        <option value="">{m.chooseSize}</option>
        {sizes.map((size) => (
          <option key={size.id} value={size.id}>
            {size.name}
          </option>
        ))}
      </SelectField>
      <FormField
        id="variant-stock"
        label={m.startingStock}
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        error={errors.stock?.message}
        {...register('stock', { valueAsNumber: true })}
      />
      <Button type="submit" className="sm:mt-6" disabled={pending}>
        {m.submit}
      </Button>
    </form>
  )
}
