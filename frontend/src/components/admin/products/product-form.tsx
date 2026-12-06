'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { type FormEvent, useRef, useState, useTransition } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import type { z } from 'zod'
import { FormError } from '@/components/auth/action-failure'
import { FormField } from '@/components/auth/form-field'
import { NativeSelect } from '@/components/admin/native-select'
import { Notice } from '@/components/admin/notice'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { AdminActionFailure } from '@/lib/admin/action-result'
import { createProductAction, updateProductAction } from '@/lib/admin/products/actions'
import { PRODUCT_FIELDS, type ProductFormValues, productSchema } from '@/lib/admin/products/schema'
import { slugify } from '@/lib/admin/slugify'
import type { Lookups } from '@/lib/api/admin/types'
import { ChildCategoryOptions } from './child-category-options'

type ProductOutput = z.output<typeof productSchema>

export const SLUG_KEPT_MESSAGE = 'The current slug is kept.'
export const SAVED_MESSAGE = 'Product details saved.'

interface ProductFormProps {
  categories: Lookups['categories']
  /** Edit mode: the product and its current details. Create mode when absent. */
  product?: { id: number; values: ProductFormValues }
}

const EMPTY: Partial<ProductFormValues> = { name: '', slug: '', description: '', isFeatured: false }

function SlugHint({ editing, name, slug }: Readonly<{ editing: boolean; name: string; slug: string }>) {
  if (slug.trim() !== '') return null
  if (editing) return <p className="text-sm text-muted-foreground">{SLUG_KEPT_MESSAGE}</p>
  const preview = slugify(name)
  return (
    <p className="text-sm text-muted-foreground">
      {preview ? `Leave empty to use: ${preview}` : 'Leave empty to generate it from the name.'}
    </p>
  )
}

/**
 * The product details (spec FR-012). Checked in the browser with the API's rules, then sent to the
 * create or update Server Action, which checks them again. Create previews the generated slug; edit
 * starts with the current slug and keeps it when the field is cleared (research R1). What was typed
 * stays on every failure.
 */
export function ProductForm({ categories, product }: Readonly<ProductFormProps>) {
  const editing = product !== undefined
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
    resolver: zodResolver(productSchema),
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
    <form onSubmit={onSubmit} noValidate className="flex max-w-2xl flex-col gap-4" aria-label="Product details">
      <FormError message={formError} />
      {saved && <Notice kind="status">{SAVED_MESSAGE}</Notice>}
      <FormField id="product-name" label="Name" error={errors.name?.message} {...register('name')} />
      <div className="flex flex-col gap-1.5">
        <FormField id="product-slug" label="Slug (optional)" error={errors.slug?.message} {...register('slug')} />
        <SlugHint editing={editing} name={name ?? ''} slug={slug ?? ''} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="product-description">Description</Label>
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
        label="Price (EGP)"
        type="number"
        inputMode="decimal"
        step="0.01"
        min="0.01"
        error={errors.price?.message}
        {...register('price', { valueAsNumber: true })}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="product-category">Category</Label>
        <NativeSelect
          id="product-category"
          aria-invalid={errors.categoryId ? true : undefined}
          aria-describedby={errors.categoryId ? 'product-category-error' : undefined}
          {...register('categoryId', { valueAsNumber: true })}
        >
          <option value="">Choose a category</option>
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
        <Label htmlFor="product-featured">Featured</Label>
      </div>
      <Button type="submit" className="self-start" disabled={pending}>
        {editing ? 'Save details' : 'Create product'}
      </Button>
    </form>
  )
}
