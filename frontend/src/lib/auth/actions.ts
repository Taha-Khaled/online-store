'use server'

import { cookies } from 'next/headers'
import { redirect, unstable_rethrow } from 'next/navigation'
import { login, logout, register } from '@/lib/api/auth'
import { mergeCart } from '@/lib/api/cart'
import { getProduct } from '@/lib/api/catalog'
import { getI18n } from '@/i18n/server'
import { type ErrorMessages, friendlyMessage } from '@/lib/api/error-messages'
import { isApiError } from '@/lib/api/errors'
import type { AuthResponse, MergeAdjustment, ProductDetails } from '@/lib/api/types'
import { type GuestLine, guestLinesSchema } from '@/lib/cart/guest-lines'
import { authSchemas, type LoginField, type RegisterField } from '@/lib/validation/auth-schemas'
import { apiFieldErrors, type FieldErrors, zodFieldErrors } from '@/lib/validation/field-errors'
import { clearSession, SESSION_COOKIES, writeSession } from './cookies'
import { mergeCookie, type MergeNotice, type MergeOutcome } from './merge-cookie'
import { landingPage, safeReturnUrl } from './return-url'

// Login, registration and logout (contracts/session.md "Server Actions"). Inputs come from the
// browser, so they are validated again here with the same schemas as the forms.

export interface ActionFailure<Field extends string> {
  ok: false
  formError?: string
  fieldErrors?: Partial<Record<Field, string>>
}


function readReturnUrl(input: unknown): string | undefined {
  const value = (input as { returnUrl?: unknown } | null)?.returnUrl
  return typeof value === 'string' ? value : undefined
}

// --- Guest cart merge (006 research R4; contracts/server-actions.md "Login / register") ---
//
// A Server Action that redirects returns nothing to the page, yet the browser must learn whether the
// merge worked (to clear its guest cart) and what was adjusted (to tell the customer). So the outcome
// travels in a 60-second flash cookie that the landing page reads and deletes (MergeResultNotice).

/** The guest lines sent with the form; anything invalid means "no guest cart" (it never blocks login). */
function readGuestLines(input: unknown): GuestLine[] {
  const parsed = guestLinesSchema.safeParse((input as { guestCart?: unknown } | null)?.guestCart)
  return parsed.success ? parsed.data : []
}

/** Product details for naming adjustments; a lookup failure only costs the name. */
async function productOrNull(slug: string): Promise<ProductDetails | null> {
  try {
    return await getProduct(slug)
  } catch (error) {
    unstable_rethrow(error)
    return null
  }
}

/**
 * Names each adjusted entry from the API's public product details for the guest line's slug — never
 * from what the browser stored. Null ("An item") when the product is gone or the variant is not in it.
 */
async function nameAdjustments(adjustments: MergeAdjustment[], lines: GuestLine[]): Promise<MergeNotice[]> {
  const products = new Map<string, Promise<ProductDetails | null>>()
  const productFor = (slug: string) => {
    if (!products.has(slug)) products.set(slug, productOrNull(slug))
    return products.get(slug)!
  }
  return Promise.all(
    adjustments.map(async ({ variantId, reason, quantity }) => {
      const line = lines.find((l) => l.variantId === variantId)
      const product = line ? await productFor(line.slug) : null
      const name = product?.variants.some((v) => v.id === variantId) ? product.name : null
      return { name, reason, quantity }
    }),
  )
}

/**
 * Merges with the token just issued: the session cookies written by this action are not read back
 * in the same request. Any failure gives `ok: false`, so the browser keeps its guest cart for the
 * next login, and the login itself still succeeds (spec FR-020).
 */
async function mergeGuestCart(auth: AuthResponse, lines: GuestLine[]): Promise<MergeOutcome> {
  const id = crypto.randomUUID()
  let adjustments: MergeAdjustment[]
  try {
    const entries = lines.map(({ variantId, quantity }) => ({ variantId, quantity }))
    adjustments = (await mergeCart(entries, auth.accessToken)).adjustments
  } catch (error) {
    unstable_rethrow(error)
    return { id, ok: false, adjustments: [], more: 0 }
  }
  return { id, ok: true, adjustments: await nameAdjustments(adjustments, lines), more: 0 }
}

async function startSession(auth: AuthResponse, input: unknown): Promise<never> {
  const store = await cookies()
  writeSession(store, auth)

  // Admins have no cart; an empty guest cart has nothing to merge (spec FR-022). No cookie then.
  const lines = readGuestLines(input)
  if (auth.user.role === 'Customer' && lines.length > 0) store.set(mergeCookie(await mergeGuestCart(auth, lines)))

  redirect(safeReturnUrl(readReturnUrl(input), landingPage(auth.user.role)))
}

function toFailure<Field extends string>(error: unknown, fields: readonly Field[], errors: ErrorMessages): ActionFailure<Field> {
  if (!isApiError(error)) throw error
  if (error.code === 'invalidCredentials') return { ok: false, formError: friendlyMessage(error.code, errors) }
  if (error.code === 'emailAlreadyExists') {
    return { ok: false, fieldErrors: { email: friendlyMessage(error.code, errors) } as FieldErrors<Field> }
  }
  const fieldErrors = apiFieldErrors(error.fieldErrors, fields)
  if (error.code === 'validationFailed' && Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors }
  return { ok: false, formError: friendlyMessage(error.code, errors) }
}

const LOGIN_FIELDS: readonly LoginField[] = ['email', 'password']
const REGISTER_FIELDS: readonly RegisterField[] = ['fullName', 'email', 'phone', 'password']

/** Logs in and redirects; on failure returns messages for the form (never which part was wrong). */
export async function loginAction(input: unknown): Promise<ActionFailure<LoginField>> {
  const { t } = await getI18n()
  const parsed = authSchemas(t.validation).loginSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors<LoginField>(parsed.error) }

  let auth: AuthResponse
  try {
    auth = await login(parsed.data)
  } catch (error) {
    return toFailure(error, LOGIN_FIELDS, t.errors)
  }
  return startSession(auth, input)
}

/** Registers a customer, logs them in and redirects. */
export async function registerAction(input: unknown): Promise<ActionFailure<RegisterField>> {
  const { t } = await getI18n()
  const parsed = authSchemas(t.validation).registerSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors<RegisterField>(parsed.error) }

  let auth: AuthResponse
  try {
    auth = await register(parsed.data)
  } catch (error) {
    return toFailure(error, REGISTER_FIELDS, t.errors)
  }
  return startSession(auth, input)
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
