'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { type ComponentProps, type FormEvent, useRef, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { FormField } from '@/components/auth/form-field'
import { NativeSelect } from '@/components/admin/native-select'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { addVariantAction } from '@/lib/admin/variants/actions'
import { NEW_VARIANT_FIELDS, type NewVariantValues, newVariantSchema } from '@/lib/admin/variants/schema'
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
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<NewVariantValues>({ resolver: zodResolver(newVariantSchema) })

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
          onResult({ kind: 'status', text: `${color} / ${size} added.` })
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
    <form onSubmit={onSubmit} noValidate aria-label="Add a variant" className="grid items-start gap-3 sm:grid-cols-4">
      <SelectField id="variant-color" label="Color" error={errors.colorId?.message} {...register('colorId', { valueAsNumber: true })}>
        <option value="">Choose a color</option>
        {colors.map((color) => (
          <option key={color.id} value={color.id}>
            {color.name}
          </option>
        ))}
      </SelectField>
      <SelectField id="variant-size" label="Size" error={errors.sizeId?.message} {...register('sizeId', { valueAsNumber: true })}>
        <option value="">Choose a size</option>
        {sizes.map((size) => (
          <option key={size.id} value={size.id}>
            {size.name}
          </option>
        ))}
      </SelectField>
      <FormField
        id="variant-stock"
        label="Starting stock"
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        error={errors.stock?.message}
        {...register('stock', { valueAsNumber: true })}
      />
      <Button type="submit" className="sm:mt-6" disabled={pending}>
        Add variant
      </Button>
    </form>
  )
}
