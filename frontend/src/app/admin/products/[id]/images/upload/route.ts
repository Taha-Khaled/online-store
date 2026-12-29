import { revalidatePath } from 'next/cache'
import { type NextRequest, NextResponse } from 'next/server'
import type { Dictionary } from '@/i18n/dictionaries/en'
import { getI18n } from '@/i18n/server'
import type { AdminActionResult } from '@/lib/admin/action-result'
import { parseId } from '@/lib/admin/id'
import { MAX_UPLOAD_BYTES, parseUploadFields, type UploadFields } from '@/lib/admin/images/upload'
import { uploadImage } from '@/lib/api/admin/images'
import { friendlyMessage } from '@/lib/api/error-messages'
import { type ApiError, isApiError } from '@/lib/api/errors'

// POST /admin/products/{id}/images/upload (specs/007-frontend-admin/contracts/upload.md, research
// R5). A Route Handler, so the Server Actions body limit stays small for the rest of the store.
// Each check stops at the first failure and answers JSON; the body is read only after the headers
// pass, counted while it is read, and forwarded only when it arrived whole. Nothing about the file
// (name, size, bytes) is logged. Messages come in the visitor's language.

type Body = { ok: true; bytes: Uint8Array<ArrayBuffer> } | { ok: false; reason: 'tooLarge' | 'unreadable' }

function reply(result: AdminActionResult, status: number): NextResponse {
  return NextResponse.json(result, { status, headers: { 'Cache-Control': 'no-store' } })
}

const fieldFailure = (t: Dictionary, fieldErrors: Record<string, string>, status = 400) =>
  reply({ ok: false, message: t.errors.validationFailed, fieldErrors }, status)
const tooLarge = (t: Dictionary) => fieldFailure(t, { file: t.admin.images.messages.tooLarge }, 413)
const unreadable = (t: Dictionary, status: number) => reply({ ok: false, message: t.admin.images.messages.unreadable }, status)
const productGone = (t: Dictionary) => reply({ ok: false, message: t.admin.products.messages.gone }, 404)

/** The same comparison Next.js makes for Server Actions: the Origin's host is the store's own host. */
function isOwnOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  const host = request.headers.get('x-forwarded-host')?.split(',')[0].trim() || request.headers.get('host')
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/** The declared body length, or null when it is missing or not a plain number. */
function declaredLength(request: NextRequest): number | null {
  const value = request.headers.get('content-length')
  return value !== null && /^\d{1,16}$/.test(value) ? Number(value) : null
}

function join(chunks: Uint8Array[], total: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

/**
 * Reads the body counting bytes: stops as soon as the count passes the limit, and refuses a body
 * whose count differs from the declared length (one cut short by the proxy's buffer, or a lying
 * header), so only a whole body is ever forwarded.
 */
async function readBody(body: ReadableStream<Uint8Array> | null, declared: number): Promise<Body> {
  if (!body) return declared === 0 ? { ok: true, bytes: new Uint8Array(0) } : { ok: false, reason: 'unreadable' }
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > MAX_UPLOAD_BYTES) {
      await reader.cancel()
      return { ok: false, reason: 'tooLarge' }
    }
    chunks.push(value)
  }
  return total === declared ? { ok: true, bytes: join(chunks, total) } : { ok: false, reason: 'unreadable' }
}

async function parseForm(bytes: Uint8Array<ArrayBuffer>, contentType: string | null): Promise<FormData | null> {
  try {
    return await new Response(bytes, { headers: { 'content-type': contentType ?? '' } }).formData()
  } catch {
    return null
  }
}

function apiForm({ file, colorId, isMain }: UploadFields): FormData {
  const form = new FormData()
  form.append('file', file)
  if (colorId !== null) form.append('colorId', String(colorId))
  form.append('isMain', String(isMain))
  return form
}

/** The API's answer in the form's terms; the API's own text is never passed through. */
function apiFailure(error: ApiError, t: Dictionary): NextResponse {
  const m = t.admin.images
  if (error.status === 401) return reply({ ok: false, message: m.messages.sessionEnded, sessionEnded: true }, 401)
  if (error.code === 'productNotFound') return productGone(t)
  if (error.code === 'invalidImage') return fieldFailure(t, { file: m.messages.notImage })
  if (error.code === 'imageConflict') return reply({ ok: false, message: m.messages.tryAgain }, 409)
  if (error.fieldErrors.colorId) return fieldFailure(t, { colorId: m.validation.imageColor })
  if (error.fieldErrors.file) return fieldFailure(t, { file: m.validation.imageFile })
  return reply({ ok: false, message: friendlyMessage(error.code, t.errors) }, 502)
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { t } = await getI18n()
  if (!isOwnOrigin(request)) return reply({ ok: false, message: t.admin.images.messages.refused }, 403)
  const productId = parseId((await params).id)
  if (productId === null) return productGone(t)

  const declared = declaredLength(request)
  if (declared === null) return unreadable(t, 411)
  if (declared > MAX_UPLOAD_BYTES) return tooLarge(t)

  const body = await readBody(request.body, declared)
  if (!body.ok) return body.reason === 'tooLarge' ? tooLarge(t) : unreadable(t, 400)

  const form = await parseForm(body.bytes, request.headers.get('content-type'))
  if (!form) return fieldFailure(t, { file: t.admin.images.validation.chooseImage })
  const fields = parseUploadFields(form, t.admin.images.validation)
  if (!fields.ok) return fieldFailure(t, fields.fieldErrors)

  try {
    await uploadImage(productId, apiForm(fields.value))
  } catch (error) {
    if (isApiError(error)) return apiFailure(error, t)
    return reply({ ok: false, message: friendlyMessage('unexpected', t.errors) }, 502)
  }

  revalidatePath('/', 'layout')
  return reply({ ok: true }, 200)
}
