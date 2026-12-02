import { z } from 'zod'
import type { PlaceOrderInput } from '@/lib/api/types'
import { phoneSchema } from './auth-schemas'

// Shipping details with the API's rules (003 FR-014; specs/006-frontend-shopping/data-model.md
// "Form models", Checkout). Used by the checkout form and again in the place-order Server Action.
// Field names are the API's, so its field errors land on the matching fields.

function text(label: string, min: number, max: number) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`)
}

export const checkoutSchema = z.object({
  shippingName: text('Full name', 2, 100),
  shippingPhone: phoneSchema,
  city: text('City', 2, 100),
  addressLine: text('Address', 5, 300),
  notes: z.string().trim().max(500, 'Notes must be at most 500 characters.'),
})

export type CheckoutInput = z.infer<typeof checkoutSchema>
export type CheckoutField = keyof CheckoutInput

export const CHECKOUT_FIELDS: readonly CheckoutField[] = ['shippingName', 'shippingPhone', 'city', 'addressLine', 'notes']

/** The API body: notes are optional, so empty notes are left out (research R10). */
export function toPlaceOrderInput({ notes, ...shipping }: CheckoutInput): PlaceOrderInput {
  return notes ? { ...shipping, notes } : shipping
}
