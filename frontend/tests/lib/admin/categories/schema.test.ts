import { describe, expect, it } from 'vitest'
import { categoryCreateSchema, categoryRenameSchema } from '@/lib/admin/categories/schema'
import { zodFieldErrors } from '@/lib/validation/field-errors'
import { ar } from '@/i18n/dictionaries/ar'
import { createCategoryCreateSchema, createCategoryRenameSchema } from '@/lib/admin/categories/schema'

const errors = (result: { success: boolean; error?: Parameters<typeof zodFieldErrors>[0] }) => (result.success ? {} : zodFieldErrors(result.error!))

describe('categoryCreateSchema (data-model.md "Form models" Category create)', () => {
  it('accepts a top-level category and a child, trimming the name', () => {
    expect(categoryCreateSchema.parse({ name: '  Hoodies ', parentId: 1 })).toEqual({ name: 'Hoodies', parentId: 1 })
    expect(categoryCreateSchema.parse({ name: 'Kids', parentId: null })).toEqual({ name: 'Kids', parentId: null })
  })

  it.each([
    ['', 'Name is required.'],
    ['   ', 'Name is required.'],
    ['A', 'Name must be at least 2 characters.'],
    ['x'.repeat(101), 'Name must be at most 100 characters.'],
    ['!!', 'The name needs at least one letter or digit.'],
  ])('refuses the name %j', (name, message) => {
    expect(errors(categoryCreateSchema.safeParse({ name, parentId: null }))).toEqual({ name: message })
  })

  it('accepts exactly 100 characters', () => {
    expect(errors(categoryCreateSchema.safeParse({ name: 'x'.repeat(100), parentId: null }))).toEqual({})
  })

  it.each([0, -1, 1.5])('refuses the parent id %s', (parentId) => {
    expect(categoryCreateSchema.safeParse({ name: 'Hoodies', parentId }).success).toBe(false)
  })
})

describe('categoryRenameSchema (data-model.md "Form models" Category rename)', () => {
  it('uses the same name rules', () => {
    expect(categoryRenameSchema.parse({ name: ' Hoodies & Sweatshirts ' })).toEqual({ name: 'Hoodies & Sweatshirts' })
    expect(errors(categoryRenameSchema.safeParse({ name: '--' }))).toEqual({ name: 'The name needs at least one letter or digit.' })
  })
})

describe('category schemas in Arabic', () => {
  const m = ar.admin.categories.validation

  it('explains every rule in Arabic', () => {
    expect(errors(createCategoryCreateSchema(m).safeParse({ name: '', parentId: -1 }))).toEqual({ name: m.nameRequired, parentId: m.parentRequired })
    expect(errors(createCategoryRenameSchema(m).safeParse({ name: 'x'.repeat(101) }))).toEqual({ name: m.nameMax })
    expect(errors(createCategoryRenameSchema(m).safeParse({ name: '!!' }))).toEqual({ name: m.nameNeedsLetter })
  })
})
