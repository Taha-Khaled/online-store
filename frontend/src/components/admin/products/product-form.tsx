'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { type FormEvent, type ReactNode, useRef, useState, useTransition } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import type { z } from 'zod'
import { FormError } from '@/components/auth/action-failure'
import { FormField } from '@/components/auth/form-field'
import { NativeSelect } from '@/components/admin/native-select'
import { Notice } from '@/components/admin/notice'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useI18n } from '@/i18n/client'
import { adminEn } from '@/i18n/dictionaries/admin-en'
import { interpolateNodes } from '@/i18n/format'
import type { AdminActionFailure } from '@/lib/admin/action-result'
import { createProductAction, updateProductAction } from '@/lib/admin/products/actions'
import { createProductSchema, PRODUCT_FIELDS, type ProductFormValues, type productSchema } from '@/lib/admin/products/schema'
import { slugify } from '@/lib/admin/slugify'
import type { Lookups } from '@/lib/api/admin/types'
import { ChildCategoryOptions } from './child-category-options'

type ProductOutput = z.output<typeof productSchema>

type FormMessages = typeof adminEn.products.form

export const SLUG_KEPT_MESSAGE = adminEn.products.form.slugKept
export const SAVED_MESSAGE = adminEn.products.form.saved

interface ProductFormProps {
  categories: Lookups['categories']
  /** Edit mode: the product and its current details. Create mode when absent. */
  product?: { id: number; values: ProductFormValues }
}

const EMPTY: Partial<ProductFormValues> = { name: '', slug: '', description: '', isFeatured: false }

function slugHintText(m: FormMessages, editing: boolean, name: string): ReactNode {
  if (editing) return m.slugKept
  const preview = slugify(name)
  return preview ? interpolateNodes(m.slugPreview, { slug: <bdi>{preview}</bdi> }) : m.slugGenerated
}

function SlugHint({ m, editing, name, slug }: Readonly<{ m: FormMessages; editing: boolean; name: string; slug: string }>) {
  if (slug.trim() !== '') return null
  return <p className="text-sm text-muted-foreground">{slugHintText(m, editing, name)}</p>
}

/**
 * The product details (spec FR-012). Checked in the browser with the API's rules, then sent to the
 * create or update Server Action, which checks them again. Create previews the generated slug; edit
 * starts with the current slug and keeps it when the field is cleared (research R1). What was typed
 * stays on every failure.
 */
export function ProductForm({ categories, product }: Readonly<ProductFormProps>) {
  const editing = product !== undefined
  const { t } = useI18n()
  const m = t.admin.products.form
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()
  const submitting = useRef(false)
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<ProductFormValues, unknown, ProductOutput>({
    resolver: zodResolver(createProductSchema(t.admin.products.validation)),
    defaultValues: product?.values ?? EMPTY,
  })
  const [name, slug] = useWatch({ control, name: ['name', 'slug'] })

  const showFailure = (failure: AdminActionFailure) => {
    for (const field of PRODUCT_FIELDS) {
      const message = failure.fieldErrors?.[field]
      if (message) setError(field, { message })
    }
    setFormError(failure.fieldErrors ? null : failure.message)
  }

  const save = (values: ProductOutput) => {
    if (submitting.current) return
    submitting.current = true
    setFormError(null)
    setSaved(false)
    startTransition(async () => {
      try {
        // Create redirects to the edit page on success and returns nothing here.
        const result = product ? await updateProductAction(product.id, values) : await createProductAction(values)
        if (!result) return
        if (result.ok) setSaved(true)
        else showFailure(result)
      } finally {
        submitting.current = false
      }
    })
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => handleSubmit(save)(event)

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-2xl flex-col gap-4" aria-label={m.label}>
      <FormError message={formError} />
      {saved && <Notice kind="status">{m.saved}</Notice>}
      <FormField id="product-name" label={m.name} error={errors.name?.message} {...register('name')} />
      <div className="flex flex-col gap-1.5">
        <FormField id="product-slug" label={m.slug} error={errors.slug?.message} {...register('slug')} />
        <SlugHint m={m} editing={editing} name={name ?? ''} slug={slug ?? ''} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="product-description">{m.description}</Label>
        <Textarea
          id="product-description"
          rows={4}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? 'product-description-error' : undefined}
          {...register('description')}
        />
        {errors.description && (
          <p id="product-description-error" className="text-sm text-destructive">
            {errors.description.message}
          </p>
        )}
      </div>
      <FormField
        id="product-price"
        label={m.price}
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0.01"
        error={errors.price?.message}
        {...register('price', { valueAsNumber: true })}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="product-category">{m.category}</Label>
        <NativeSelect
          id="product-category"
          aria-invalid={errors.categoryId ? true : undefined}
          aria-describedby={errors.categoryId ? 'product-category-error' : undefined}
          {...register('categoryId', { valueAsNumber: true })}
        >
          <option value="">{m.chooseCategory}</option>
          <ChildCategoryOptions categories={categories} />
        </NativeSelect>
        {errors.categoryId && (
          <p id="product-category-error" className="text-sm text-destructive">
            {errors.categoryId.message}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2">
        <input id="product-featured" type="checkbox" className="size-4 accent-primary" {...register('isFeatured')} />
        <Label htmlFor="product-featured">{m.featured}</Label>
      </div>
      <Button type="submit" className="self-start" disabled={pending}>
        {editing ? m.save : m.create}
      </Button>
    </form>
  )
}
