import { z } from 'zod'
import { type Dictionary, en } from '@/i18n/dictionaries/en'

// Same rules as the API (002 FR-013 registration, FR-014 login; data-model.md "Form models").
// Used in the browser (react-hook-form) and again in the Server Actions, each with the messages of
// the visitor's language: the schemas are built from a dictionary's `validation` (008 research R7).

export type ValidationMessages = Dictionary['validation']

/** Phone as the API accepts it (002 FR-013, 003 FR-014): up to 20 ASCII digits with an optional leading +. */
export function createPhoneSchema(m: ValidationMessages) {
  return z
    .string()
    .trim()
    .min(1, m.phoneRequired)
    .max(20, m.phoneMax)
    .regex(/^\+?\d+$/, m.phoneFormat)
}

function build(m: ValidationMessages) {
  const email = z.string().trim().min(1, m.emailRequired).max(256, m.emailMax).pipe(z.email(m.emailFormat))

  const registerSchema = z.object({
    fullName: z.string().trim().min(2, m.fullNameMin).max(100, m.fullNameMax),
    email,
    phone: createPhoneSchema(m),
    password: z
      .string()
      .min(8, m.passwordMin)
      .max(128, m.passwordMax)
      // Letters and digits of any script count, as in the API.
      .regex(/\p{L}/u, m.passwordLetter)
      .regex(/\p{Nd}/u, m.passwordDigit),
  })

  const loginSchema = z.object({
    email: z.string().trim().min(1, m.emailRequired),
    password: z.string().min(1, m.passwordRequired).max(128, m.passwordMax),
  })

  return { registerSchema, loginSchema }
}

export type AuthSchemas = ReturnType<typeof build>

const built = new WeakMap<ValidationMessages, AuthSchemas>()

/** The auth schemas with the given messages (built once per dictionary). */
export function authSchemas(m: ValidationMessages): AuthSchemas {
  let schemas = built.get(m)
  if (!schemas) {
    schemas = build(m)
    built.set(m, schemas)
  }
  return schemas
}

/** The English schemas. */
export const { registerSchema, loginSchema } = authSchemas(en.validation)

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type RegisterField = keyof RegisterInput
export type LoginField = keyof LoginInput
