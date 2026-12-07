import { revalidatePath } from 'next/cache'
import { type NextRequest, NextResponse } from 'next/server'
import { type AdminActionResult, CHECK_FIELDS_MESSAGE } from '@/lib/admin/action-result'
import { parseId } from '@/lib/admin/id'
import { CHOOSE_IMAGE_MESSAGE, IMAGE_COLOR_MESSAGE, IMAGE_FILE_MESSAGE, MAX_UPLOAD_BYTES, parseUploadFields, type UploadFields } from '@/lib/admin/images/upload'
import { uploadImage } from '@/lib/api/admin/images'
import { friendlyMessage } from '@/lib/api/error-messages'
import { type ApiError, isApiError } from '@/lib/api/errors'

// POST /admin/products/{id}/images/upload (specs/007-frontend-admin/contracts/upload.md, research
// R5). A Route Handler, so the Server Actions body limit stays small for the rest of the store.
// Each check stops at the first failure and answers JSON; the body is read only after the headers
// pass, counted while it is read, and forwarded only when it arrived whole. Nothing about the file
// (name, size, bytes) is logged.

const UNREADABLE_MESSAGE = 'The upload could not be read. Please try again.'
const TOO_LARGE_MESSAGE = 'The file is larger than 5 MB.'
const PRODUCT_GONE_MESSAGE = 'This product no longer exists.'

type Body = { ok: true; bytes: Uint8Array<ArrayBuffer> } | { ok: false; reason: 'tooLarge' | 'unreadable' }

function reply(result: AdminActionResult, status: number): NextResponse {
  return NextResponse.json(result, { status, headers: { 'Cache-Control': 'no-store' } })
}

const fieldFailure = (fieldErrors: Record<string, string>, status = 400) => reply({ ok: false, message: CHECK_FIELDS_MESSAGE, fieldErrors }, status)
const tooLarge = () => fieldFailure({ file: TOO_LARGE_MESSAGE }, 413)
const unreadable = (status: number) => reply({ ok: false, message: UNREADABLE_MESSAGE }, status)
const productGone = () => reply({ ok: false, message: PRODUCT_GONE_MESSAGE }, 404)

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
function apiFailure(error: ApiError): NextResponse {
  if (error.status === 401) return reply({ ok: false, message: 'Your session has ended.', sessionEnded: true }, 401)
  if (error.code === 'productNotFound') return productGone()
  if (error.code === 'invalidImage') return fieldFailure({ file: 'This file is not a JPEG, PNG or WebP image.' })
  if (error.code === 'imageConflict') return reply({ ok: false, message: 'Please try again.' }, 409)
  if (error.fieldErrors.colorId) return fieldFailure({ colorId: IMAGE_COLOR_MESSAGE })
  if (error.fieldErrors.file) return fieldFailure({ file: IMAGE_FILE_MESSAGE })
  return reply({ ok: false, message: friendlyMessage(error.code) }, 502)
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  if (!isOwnOrigin(request)) return reply({ ok: false, message: 'This upload was refused.' }, 403)
  const productId = parseId((await params).id)
  if (productId === null) return productGone()

  const declared = declaredLength(request)
  if (declared === null) return unreadable(411)
  if (declared > MAX_UPLOAD_BYTES) return tooLarge()

  const body = await readBody(request.body, declared)
  if (!body.ok) return body.reason === 'tooLarge' ? tooLarge() : unreadable(400)

  const form = await parseForm(body.bytes, request.headers.get('content-type'))
  if (!form) return fieldFailure({ file: CHOOSE_IMAGE_MESSAGE })
  const fields = parseUploadFields(form)
  if (!fields.ok) return fieldFailure(fields.fieldErrors)

  try {
    await uploadImage(productId, apiForm(fields.value))
  } catch (error) {
    if (isApiError(error)) return apiFailure(error)
    return reply({ ok: false, message: friendlyMessage('unexpected') }, 502)
  }

  revalidatePath('/', 'layout')
  return reply({ ok: true }, 200)
}
