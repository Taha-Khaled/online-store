import { type Dictionary, en } from '@/i18n/dictionaries/en'

// Friendly, user-facing text for API error codes (FR-011). Pure: also used by client components.
// The messages live in the dictionaries (`errors`, 008 research R4); English unless the caller
// passes the visitor's.

export type ErrorMessages = Dictionary['errors']

export const GENERIC_ERROR_MESSAGE = en.errors.generic

export function friendlyMessage(code: string, messages: ErrorMessages = en.errors): string {
  return Object.hasOwn(messages, code) ? messages[code as keyof ErrorMessages] : messages.generic
}
