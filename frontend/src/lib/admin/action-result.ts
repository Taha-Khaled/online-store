import type { z } from 'zod'
import { type ErrorMessages, friendlyMessage } from '@/lib/api/error-messages'
import { zodFieldErrors } from '@/lib/validation/field-errors'

// The one result every admin Server Action and the upload route return
// (specs/007-frontend-admin/data-model.md "Action result"). Pure: no server-only imports, so the
// client components that read it can share the type. Raw API codes never reach the UI (FR-006).

export interface AdminActionFailure {
  ok: false
  /** Friendly, never a raw code. */
  message: string
  /** On the form's own field names. */
  fieldErrors?: Record<string, string>
  /** `productNotReady`: what a product lacks before it can be activated. */
  missing?: { variants: boolean; images: boolean }
  /** `stockChanged`: the stock and version now, to show and to apply again on purpose. */
  conflict?: { currentStock: number; version: string }
  /** Upload route only: the session ended (Server Actions redirect instead). */
  sessionEnded?: true
}

export type AdminActionResult = { ok: true; notice?: string } | AdminActionFailure

/** A friendly message for an API code, optionally shown on one of the form's fields. */
export type CodeMessage = string | { message: string; field: string }

/** Per-action messages by API code (contracts/server-actions.md); other codes use `friendlyMessage`. */
export type CodeMessages = Readonly<Record<string, CodeMessage>>

/** What the actions need from an `ApiError` (kept structural so this module stays pure). */
export interface ApiErrorLike {
  code: string
  fieldErrors: Record<string, string>
}

export const CHECK_FIELDS_MESSAGE = 'Please check the highlighted fields.'

function pickFields(source: Record<string, string>, fields: readonly string[]): Record<string, string> {
  const picked: Record<string, string> = {}
  for (const field of fields) {
    if (source[field]) picked[field] = source[field]
  }
  return picked
}

function failure(message: string, fieldErrors: Partial<Record<string, string>>): AdminActionFailure {
  const kept = Object.fromEntries(Object.entries(fieldErrors).filter((entry): entry is [string, string] => Boolean(entry[1])))
  return Object.keys(kept).length > 0 ? { ok: false, message, fieldErrors: kept } : { ok: false, message }
}

/**
 * Maps an API error: the action's own message for the code (on a field when given), else the shared
 * friendly message (from `errors`, the visitor's language); the API's field errors are kept only for
 * fields this form has.
 */
export function toFailure(
  error: ApiErrorLike,
  messages: CodeMessages,
  fields: readonly string[] = [],
  errors?: ErrorMessages,
): AdminActionFailure {
  const entry = messages[error.code]
  const fieldErrors = pickFields(error.fieldErrors, fields)
  if (entry === undefined) return failure(friendlyMessage(error.code, errors), fieldErrors)
  if (typeof entry === 'string') return failure(entry, fieldErrors)
  return failure(entry.message, { ...fieldErrors, [entry.field]: entry.message })
}

/**
 * Input that failed the form's schema on the server: field messages, no API call. The summary comes
 * from `errors` (the visitor's language) when given.
 */
export function invalidInput(error: z.ZodError, errors?: ErrorMessages): AdminActionFailure {
  return failure(errors?.validationFailed ?? CHECK_FIELDS_MESSAGE, zodFieldErrors(error))
}
