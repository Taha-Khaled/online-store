import { z } from 'zod'
import { en } from '@/i18n/dictionaries/en'
import type { PlaceOrderInput } from '@/lib/api/types'
import { createPhoneSchema, type ValidationMessages } from './auth-schemas'

// Shipping details with the API's rules (003 FR-014; specs/006-frontend-shopping/data-model.md
// "Form models", Checkout). Used by the checkout form and again in the place-order Server Action,
// each with the messages of the visitor's language (008 research R7). Field names are the API's,
// so its field errors land on the matching fields.

interface TextMessages {
  required: string
  min: string
  max: string
}

function text(messages: TextMessages, min: number, max: number) {
  return z.string().trim().min(1, messages.required).min(min, messages.min).max(max, messages.max)
}

function build(m: ValidationMessages) {
  return z.object({
    shippingName: text({ required: m.fullNameRequired, min: m.fullNameMin, max: m.fullNameMax }, 2, 100),
    shippingPhone: createPhoneSchema(m),
    city: text({ required: m.cityRequired, min: m.cityMin, max: m.cityMax }, 2, 100),
    addressLine: text({ required: m.addressRequired, min: m.addressMin, max: m.addressMax }, 5, 300),
    notes: z.string().trim().max(500, m.notesMax),
  })
}

export type CheckoutSchema = ReturnType<typeof build>

const built = new WeakMap<ValidationMessages, CheckoutSchema>()

/** The checkout schema with the given messages (built once per dictionary). */
export function createCheckoutSchema(m: ValidationMessages): CheckoutSchema {
  let schema = built.get(m)
  if (!schema) {
    schema = build(m)
    built.set(m, schema)
  }
  return schema
}

/** The English schema. */
export const checkoutSchema = createCheckoutSchema(en.validation)

export type CheckoutInput = z.infer<typeof checkoutSchema>
export type CheckoutField = keyof CheckoutInput

export const CHECKOUT_FIELDS: readonly CheckoutField[] = ['shippingName', 'shippingPhone', 'city', 'addressLine', 'notes']

/** The API body: notes are optional, so empty notes are left out (research R10). */
export function toPlaceOrderInput({ notes, ...shipping }: CheckoutInput): PlaceOrderInput {
  return notes ? { ...shipping, notes } : shipping
}
