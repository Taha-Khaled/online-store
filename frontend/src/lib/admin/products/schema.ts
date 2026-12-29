import { z } from 'zod'
import { adminEn } from '@/i18n/dictionaries/admin-en'
import { interpolate } from '@/i18n/format'
import type { SaveProductInput } from '@/lib/api/admin/types'
import { isSlug, MAX_SLUG_LENGTH, RESERVED_PRODUCT_SLUGS, slugify } from '../slugify'

// The product details form with the API's rules (specs/007-frontend-admin/data-model.md "Form
// models": Product `name`, `slug`, `description`, `price`, `categoryId`, `isFeatured`). Used by the
// form in the browser and again by the Server Actions, each with the messages of the visitor's
// language (008 research R7). Field names are the API's, so its field errors land on the matching
// fields. Create and edit share the rules (research R1): an empty slug is sent as `null`, which the
// API generates on create and keeps on edit; the form says which.

export const MAX_PRICE = 1_000_000
const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/

export type ProductValidationMessages = typeof adminEn.products.validation

export const NAME_NEEDS_LETTER_MESSAGE = adminEn.products.validation.nameNeedsLetter
export const SLUG_FORM_MESSAGE = adminEn.products.validation.slugFormat
export const SLUG_RESERVED_MESSAGE = adminEn.products.validation.slugReserved

function build(m: ProductValidationMessages) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, m.nameRequired)
      .min(2, m.nameMin)
      .max(200, m.nameMax)
      .refine((name) => slugify(name) !== '', m.nameNeedsLetter),
    slug: z
      .string()
      .trim()
      .max(MAX_SLUG_LENGTH, interpolate(m.slugMax, { max: MAX_SLUG_LENGTH }))
      .refine((slug) => slug === '' || isSlug(slug), m.slugFormat)
      .refine((slug) => !RESERVED_PRODUCT_SLUGS.includes(slug), m.slugReserved),
    description: z.string().trim().max(2000, m.descriptionMax),
    price: z
      .number({ error: m.priceRequired })
      .positive(m.pricePositive)
      .max(MAX_PRICE, m.priceMax)
      .refine((price) => TWO_DECIMALS.test(String(price)), m.priceDecimals),
    categoryId: z.number({ error: m.categoryRequired }).int().positive(m.categoryRequired),
    isFeatured: z.boolean(),
  })
}

export type ProductSchema = ReturnType<typeof build>

const built = new WeakMap<ProductValidationMessages, ProductSchema>()

/** The product schema with the given messages (built once per dictionary). */
export function createProductSchema(m: ProductValidationMessages): ProductSchema {
  let schema = built.get(m)
  if (!schema) {
    schema = build(m)
    built.set(m, schema)
  }
  return schema
}

/** The English schema. */
export const productSchema = createProductSchema(adminEn.products.validation)

/** What the form holds (before trimming). */
export type ProductFormValues = z.input<typeof productSchema>
export type ProductField = keyof ProductFormValues

export const PRODUCT_FIELDS: readonly ProductField[] = ['name', 'slug', 'description', 'price', 'categoryId', 'isFeatured']

/** The API body: an empty slug is `null` (generated on create, kept on edit). */
export function toSaveProductInput(values: z.output<typeof productSchema>): SaveProductInput {
  return { ...values, slug: values.slug === '' ? null : values.slug }
}
