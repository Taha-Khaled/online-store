'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { type FormEvent, useMemo, useRef, useState, useTransition } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import type { z } from 'zod'
import { FormError } from '@/components/auth/action-failure'
import { FormField } from '@/components/auth/form-field'
import { NativeSelect } from '@/components/admin/native-select'
import { Notice } from '@/components/admin/notice'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useT } from '@/i18n/client'
import type { adminEn } from '@/i18n/dictionaries/admin-en'
import { interpolateNodes } from '@/i18n/format'
import { createCategoryAction } from '@/lib/admin/categories/actions'
import { type CategoryCreateValues, type categoryCreateSchema, createCategoryCreateSchema } from '@/lib/admin/categories/schema'
import { childCategorySlug, slugify } from '@/lib/admin/slugify'
import type { Lookups } from '@/lib/api/admin/types'

type CategoryCreateOutput = z.output<typeof categoryCreateSchema>

interface CategoryFormProps {
  /** The tree from the lookups: only its top-level categories are offered as parents. */
  categories: Lookups['categories']
}

const CREATE_FIELDS = ['name', 'parentId'] as const

const toParentId = (value: unknown) => (value === '' || value === null || value === undefined ? null : Number(value))

/** The slug the API will make: `slugify(name)`, or `<parent slug>-<slugify(name)>` for a child (R10). */
function SlugPreview({ m, name, parentSlug }: Readonly<{ m: typeof adminEn.categories.form; name: string; parentSlug: string | undefined }>) {
  const slug = parentSlug === undefined ? slugify(name) : childCategorySlug(parentSlug, name)
  return <p className="text-sm text-muted-foreground">{slug ? interpolateNodes(m.slugPreview, { slug: <bdi>{slug}</bdi> }) : m.slugFromName}</p>
}

/** A new top-level category, or a child under a top-level one (spec FR-024). */
export function CategoryForm({ categories }: Readonly<CategoryFormProps>) {
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const submitting = useRef(false)
  const categoriesText = useT().admin.categories
  const m = categoriesText.form
  const schema = useMemo(() => createCategoryCreateSchema(categoriesText.validation), [categoriesText.validation])
  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors },
  } = useForm<CategoryCreateValues, unknown, CategoryCreateOutput>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', parentId: null },
  })
  const [name, parentId] = useWatch({ control, name: ['name', 'parentId'] })
  const parentSlug = categories.find((category) => category.id === parentId)?.slug

  const create = (values: CategoryCreateOutput) => {
    if (submitting.current) return
    submitting.current = true
    setFormError(null)
    setNotice(null)
    startTransition(async () => {
      try {
        const result = await createCategoryAction(values)
        if (result.ok) {
          setNotice(result.notice ?? null)
          reset()
          return
        }
        for (const field of CREATE_FIELDS) {
          const message = result.fieldErrors?.[field]
          if (message) setError(field, { message })
        }
        setFormError(result.fieldErrors ? null : result.message)
      } finally {
        submitting.current = false
      }
    })
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => handleSubmit(create)(event)

  return (
    <form onSubmit={onSubmit} noValidate aria-label={categoriesText.newCategory} className="flex max-w-xl flex-col gap-4">
      <FormError message={formError} />
      {notice && <Notice kind="status">{notice}</Notice>}
      <FormField id="category-name" label={m.name} error={errors.name?.message} {...register('name')} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="category-parent">{m.parent}</Label>
        <NativeSelect
          id="category-parent"
          aria-invalid={errors.parentId ? true : undefined}
          aria-describedby={errors.parentId ? 'category-parent-error' : undefined}
          {...register('parentId', { setValueAs: toParentId })}
        >
          <option value="">{m.noParent}</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </NativeSelect>
        {errors.parentId && (
          <p id="category-parent-error" className="text-sm text-destructive">
            {errors.parentId.message}
          </p>
        )}
      </div>
      <SlugPreview m={m} name={name ?? ''} parentSlug={parentSlug} />
      <Button type="submit" className="self-start" disabled={pending}>
        {m.create}
      </Button>
    </form>
  )
}
