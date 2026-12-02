import { z } from 'zod'

// Same rules as the API (002 FR-013 registration, FR-014 login; data-model.md "Form models").
// Used in the browser (react-hook-form) and again in the Server Actions.

const email = z
  .string()
  .trim()
  .min(1, 'Email is required.')
  .max(256, 'Email must be at most 256 characters.')
  .pipe(z.email('Enter a valid email address.'))

/** Phone as the API accepts it (002 FR-013, 003 FR-014): up to 20 ASCII digits with an optional leading +. */
export const phoneSchema = z
  .string()
  .trim()
  .min(1, 'Phone is required.')
  .max(20, 'Phone must be at most 20 characters.')
  .regex(/^\+?[0-9]+$/, 'Use digits only, with an optional leading +.')

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name must be at most 100 characters.'),
  email,
  phone: phoneSchema,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be at most 128 characters.')
    // Letters and digits of any script count, as in the API.
    .regex(/\p{L}/u, 'Password must contain at least one letter.')
    .regex(/\p{Nd}/u, 'Password must contain at least one digit.'),
})

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required.'),
  password: z.string().min(1, 'Password is required.').max(128, 'Password must be at most 128 characters.'),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type RegisterField = keyof RegisterInput
export type LoginField = keyof LoginInput
