import type { z } from 'zod'

// Field messages for forms, from the browser-side schema or from the API (005 FR-011). Pure, shared
// by the Server Actions (a 'use server' module may only export async functions).

export type FieldErrors<Field extends string> = Partial<Record<Field, string>>

/** The first message per field. */
export function zodFieldErrors<Field extends string>(error: z.ZodError): FieldErrors<Field> {
  const errors: Record<string, string> = {}
  for (const issue of error.issues) errors[String(issue.path[0])] ??= issue.message
  return errors as FieldErrors<Field>
}

/** The API's own field messages, for the fields this form has. */
export function apiFieldErrors<Field extends string>(source: Record<string, string>, fields: readonly Field[]): FieldErrors<Field> {
  const errors: FieldErrors<Field> = {}
  for (const field of fields) {
    if (source[field]) errors[field] = source[field]
  }
  return errors
}
