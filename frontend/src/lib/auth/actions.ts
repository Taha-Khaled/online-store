'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { z } from 'zod'
import { login, logout, register } from '@/lib/api/auth'
import { friendlyMessage } from '@/lib/api/error-messages'
import { isApiError } from '@/lib/api/errors'
import type { AuthResponse } from '@/lib/api/types'
import {
  type LoginField,
  loginSchema,
  type RegisterField,
  registerSchema,
} from '@/lib/validation/auth-schemas'
import { clearSession, SESSION_COOKIES, writeSession } from './cookies'
import { landingPage, safeReturnUrl } from './return-url'

// Login, registration and logout (contracts/session.md "Server Actions"). Inputs come from the
// browser, so they are validated again here with the same schemas as the forms.

export interface ActionFailure<Field extends string> {
  ok: false
  formError?: string
  fieldErrors?: Partial<Record<Field, string>>
}

type FieldErrors<Field extends string> = Partial<Record<Field, string>>

function zodFieldErrors<Field extends string>(error: z.ZodError): FieldErrors<Field> {
  const errors: Record<string, string> = {}
  for (const issue of error.issues) errors[String(issue.path[0])] ??= issue.message
  return errors as FieldErrors<Field>
}

/** The API's own field messages, for the fields this form has. */
function apiFieldErrors<Field extends string>(source: Record<string, string>, fields: readonly Field[]): FieldErrors<Field> {
  const errors: FieldErrors<Field> = {}
  for (const field of fields) {
    if (source[field]) errors[field] = source[field]
  }
  return errors
}

function readReturnUrl(input: unknown): string | undefined {
  const value = (input as { returnUrl?: unknown } | null)?.returnUrl
  return typeof value === 'string' ? value : undefined
}

async function startSession(auth: AuthResponse, returnUrl: string | undefined): Promise<never> {
  writeSession(await cookies(), auth)
  redirect(safeReturnUrl(returnUrl, landingPage(auth.user.role)))
}

function toFailure<Field extends string>(error: unknown, fields: readonly Field[]): ActionFailure<Field> {
  if (!isApiError(error)) throw error
  if (error.code === 'invalidCredentials') return { ok: false, formError: friendlyMessage(error.code) }
  if (error.code === 'emailAlreadyExists') {
    return { ok: false, fieldErrors: { email: friendlyMessage(error.code) } as FieldErrors<Field> }
  }
  const fieldErrors = apiFieldErrors(error.fieldErrors, fields)
  if (error.code === 'validationFailed' && Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors }
  return { ok: false, formError: friendlyMessage(error.code) }
}

const LOGIN_FIELDS: readonly LoginField[] = ['email', 'password']
const REGISTER_FIELDS: readonly RegisterField[] = ['fullName', 'email', 'phone', 'password']

/** Logs in and redirects; on failure returns messages for the form (never which part was wrong). */
export async function loginAction(input: unknown): Promise<ActionFailure<LoginField>> {
  const parsed = loginSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors<LoginField>(parsed.error) }

  let auth: AuthResponse
  try {
    auth = await login(parsed.data)
  } catch (error) {
    return toFailure(error, LOGIN_FIELDS)
  }
  return startSession(auth, readReturnUrl(input))
}

/** Registers a customer, logs them in and redirects. */
export async function registerAction(input: unknown): Promise<ActionFailure<RegisterField>> {
  const parsed = registerSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors<RegisterField>(parsed.error) }

  let auth: AuthResponse
  try {
    auth = await register(parsed.data)
  } catch (error) {
    return toFailure(error, REGISTER_FIELDS)
  }
  return startSession(auth, readReturnUrl(input))
}

/** Ends the session on the API and always clears this device's cookies, even if the API fails. */
export async function logoutAction(): Promise<void> {
  const store = await cookies()
  const refreshToken = store.get(SESSION_COOKIES.refreshToken)?.value
  if (refreshToken) {
    // Logging out of this device never depends on the API being reachable.
    await logout(refreshToken).catch(() => undefined)
  }
  clearSession(store)
  redirect('/')
}
