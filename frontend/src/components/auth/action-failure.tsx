import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import type { ActionFailure } from '@/lib/auth/actions'

/** Puts a Server Action's field errors on the form fields; returns its form-level message, if any. */
export function applyActionFailure<Values extends FieldValues>(
  result: ActionFailure<Path<Values>>,
  fields: readonly Path<Values>[],
  setError: UseFormSetError<Values>,
): string | null {
  for (const field of fields) {
    const message = result.fieldErrors?.[field]
    if (message) setError(field, { message })
  }
  return result.formError ?? null
}

/** Form-level message (e.g. the generic login error). */
export function FormError({ message }: Readonly<{ message: string | null }>) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  )
}
