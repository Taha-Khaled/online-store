// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { revalidatePath } from 'next/cache'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '@/app/admin/products/[id]/images/upload/route'
import { MAX_IMAGE_BYTES, MAX_UPLOAD_BYTES } from '@/lib/admin/images/upload'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { ar } from '@/i18n/dictionaries/ar'
import { adminProducts } from '../msw/admin'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const API_UPLOAD = 'http://api.test/api/admin/products/:id/images'
const UPLOAD_CALL = 'POST /api/admin/products/:id/images'
const STORE = 'http://store.test'
const CHECK = 'Please check the highlighted fields.'
const UNREADABLE = { ok: false, message: 'The upload could not be read. Please try again.' }
const TOO_LARGE = { ok: false, message: CHECK, fieldErrors: { file: 'The file is larger than 5 MB.' } }

const png = (size = 16, name = 'shirt.png', type = 'image/png') => new File([new Uint8Array(size).fill(7)], name, { type })

function formOf(entries: [string, string | File][]): FormData {
  const form = new FormData()
  for (const [key, value] of entries) form.append(key, value)
  return form
}

/** The multipart bytes and content type a browser would send for this form. */
async function encode(form: FormData) {
  const response = new Response(form)
  return { bytes: new Uint8Array(await response.arrayBuffer()), contentType: response.headers.get('content-type')! }
}

function streamOf(...chunks: Uint8Array[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk)
      controller.close()
    },
  })
}

interface CallOptions {
  id?: string
  /** `undefined` leaves the header out of the request entirely. */
  headers?: Record<string, string | undefined>
  body?: ReadableStream<Uint8Array> | null
}

const present = (headers: Record<string, string | undefined>) =>
  Object.fromEntries(Object.entries(headers).filter((entry): entry is [string, string] => entry[1] !== undefined))

function call({ id = '1', headers = {}, body = null }: CallOptions) {
  const request = new NextRequest(`${STORE}/admin/products/${id}/images/upload`, {
    method: 'POST',
    headers: present({ host: 'store.test', origin: STORE, ...headers }),
    body,
    duplex: 'half',
  } as ConstructorParameters<typeof NextRequest>[1])
  return POST(request, { params: Promise.resolve({ id }) })
}

async function upload(form: FormData, options: Omit<CallOptions, 'body'> = {}) {
  const { bytes, contentType } = await encode(form)
  return call({
    ...options,
    headers: { 'content-type': contentType, 'content-length': String(bytes.byteLength), ...options.headers },
    body: streamOf(bytes),
  })
}

async function expectReply(response: Response, status: number, body: unknown) {
  expect(response.status).toBe(status)
  expect(response.headers.get('content-type')).toContain('application/json')
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(await response.json()).toEqual(body)
}

const logSpies = () => (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) => vi.spyOn(console, method))

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
  vi.mocked(revalidatePath).mockClear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('POST /admin/products/{id}/images/upload — before the body is read', () => {
  it.each([
    ['absent from the request', { origin: undefined }],
    ['empty', { origin: '' }],
    ['another site', { origin: 'https://evil.test' }],
    ['the same host on another port', { origin: 'http://store.test:8080' }],
    ['"null"', { origin: 'null' }],
  ])('refuses an Origin that is %s', async (_, headers) => {
    const response = await upload(formOf([['file', png()]]), { headers })
    await expectReply(response, 403, { ok: false, message: 'This upload was refused.' })
    expect(callCount(UPLOAD_CALL)).toBe(0)
  })

  it('sends no Origin header at all in the absent case', () => {
    const request = new NextRequest(STORE, { headers: present({ origin: undefined }) })
    expect(request.headers.has('origin')).toBe(false)
  })

  it('compares the Origin with the forwarded host when a proxy sets one', async () => {
    const headers = { origin: 'https://shop.example', 'x-forwarded-host': 'shop.example, inner.test' }
    expect((await upload(formOf([['file', png()]]), { headers })).status).toBe(200)
    expect((await upload(formOf([['file', png()]]), { headers: { 'x-forwarded-host': 'shop.example' } })).status).toBe(403)
  })

  it.each(['abc', '0', '-1', '2147483648'])('answers "no longer exists" for the id %j', async (id) => {
    await expectReply(await upload(formOf([['file', png()]]), { id }), 404, { ok: false, message: 'This product no longer exists.' })
    expect(callCount(UPLOAD_CALL)).toBe(0)
  })

  it.each([
    ['missing', undefined],
    ['not a number', 'abc'],
    ['negative', '-5'],
  ])('refuses a Content-Length that is %s (411), without reading the body', async (_, length) => {
    const { bytes, contentType } = await encode(formOf([['file', png()]]))
    let pulled = false
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled = true
        controller.enqueue(bytes)
        controller.close()
      },
    }, { highWaterMark: 0 })
    const headers: Record<string, string> = { 'content-type': contentType }
    if (length !== undefined) headers['content-length'] = length
    await expectReply(await call({ headers, body }), 411, UNREADABLE)
    expect(pulled).toBe(false)
    expect(callCount(UPLOAD_CALL)).toBe(0)
  })

  it('refuses a declared length above 5 MiB + 64 KiB (413) without reading the body', async () => {
    let pulled = false
    const body = new ReadableStream<Uint8Array>({
      pull() {
        pulled = true
      },
    }, { highWaterMark: 0 })
    const headers = { 'content-type': 'multipart/form-data; boundary=x', 'content-length': String(MAX_UPLOAD_BYTES + 1) }
    await expectReply(await call({ headers, body }), 413, TOO_LARGE)
    expect(pulled).toBe(false)
  })
})

describe('POST /admin/products/{id}/images/upload — reading the body', () => {
  it('stops reading as soon as the count passes the limit, whatever the header said (413)', async () => {
    const chunk = new Uint8Array(1024 * 1024)
    let sent = 0
    let cancelled = false
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 1
        controller.enqueue(chunk)
      },
      cancel() {
        cancelled = true
      },
    })
    const headers = { 'content-type': 'multipart/form-data; boundary=x', 'content-length': '1000' }
    await expectReply(await call({ headers, body }), 413, TOO_LARGE)
    expect(cancelled).toBe(true)
    expect(sent).toBeLessThanOrEqual(7)
    expect(callCount(UPLOAD_CALL)).toBe(0)
  })

  it('refuses a body shorter than its Content-Length, as one cut off by the proxy (400)', async () => {
    const { bytes, contentType } = await encode(formOf([['file', png(1000)]]))
    const headers = { 'content-type': contentType, 'content-length': String(bytes.byteLength) }
    await expectReply(await call({ headers, body: streamOf(bytes.subarray(0, bytes.byteLength - 200)) }), 400, UNREADABLE)
    expect(callCount(UPLOAD_CALL)).toBe(0)
  })

  it('refuses a body longer than its Content-Length but under the limit (400)', async () => {
    const { bytes, contentType } = await encode(formOf([['file', png()]]))
    const headers = { 'content-type': contentType, 'content-length': String(bytes.byteLength - 10) }
    await expectReply(await call({ headers, body: streamOf(bytes) }), 400, UNREADABLE)
    expect(callCount(UPLOAD_CALL)).toBe(0)
  })

  it('refuses a declared body that never arrives (400)', async () => {
    await expectReply(await call({ headers: { 'content-length': '10' }, body: null }), 400, UNREADABLE)
  })

  it('reads a body split over several chunks', async () => {
    const { bytes, contentType } = await encode(formOf([['file', png(5000)]]))
    const headers = { 'content-type': contentType, 'content-length': String(bytes.byteLength) }
    const body = streamOf(bytes.subarray(0, 100), bytes.subarray(100, 3000), bytes.subarray(3000))
    expect((await call({ headers, body })).status).toBe(200)
  })

  it.each([
    ['an empty body', { 'content-length': '0' }, null],
    ['a body that is not form data', { 'content-length': '5', 'content-type': 'text/plain' }, streamOf(new TextEncoder().encode('hello'))],
  ])('asks for an image for %s', async (_, headers, body) => {
    await expectReply(await call({ headers, body }), 400, { ok: false, message: CHECK, fieldErrors: { file: 'Choose an image to upload.' } })
    expect(callCount(UPLOAD_CALL)).toBe(0)
  })
})

describe('POST /admin/products/{id}/images/upload — the fields', () => {
  it.each([
    ['two files', formOf([['file', png()], ['file', png()]]), { file: 'Choose an image to upload.' }],
    ['a file that is not an image', formOf([['file', png(16, 'notes.jpg', 'text/plain')]]), { file: 'Use a JPEG, PNG or WebP image of up to 5 MB.' }],
    ['an image over 5 MiB', formOf([['file', png(MAX_IMAGE_BYTES + 1)]]), { file: 'Use a JPEG, PNG or WebP image of up to 5 MB.' }],
    ['a bad color id', formOf([['file', png()], ['colorId', 'x']]), { colorId: "Choose one of the product's colors." }],
  ])('refuses %s without calling the API', async (_, form, fieldErrors) => {
    await expectReply(await upload(form), 400, { ok: false, message: CHECK, fieldErrors })
    expect(callCount(UPLOAD_CALL)).toBe(0)
  })

  it('accepts an image of exactly 5 MiB', async () => {
    expect((await upload(formOf([['file', png(MAX_IMAGE_BYTES)]]))).status).toBe(200)
  })
})

describe('POST /admin/products/{id}/images/upload — forwarding to the API', () => {
  it('forwards the file, color and main flag as multipart and refreshes the pages', async () => {
    let received: FormData | undefined
    server.use(
      http.post(API_UPLOAD, async ({ request }) => {
        received = await request.formData()
        return HttpResponse.json({ id: 90, url: '/images/uploads/90.png', colorId: 1, colorName: 'Black', displayOrder: 2, isMain: true }, { status: 201 })
      }),
    )
    const response = await upload(formOf([['file', png(64)], ['colorId', '1'], ['isMain', 'true']]))
    await expectReply(response, 200, { ok: true })
    const file = received!.get('file') as File
    expect(file.type).toBe('image/png')
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array(64).fill(7))
    expect(received!.get('colorId')).toBe('1')
    expect(received!.get('isMain')).toBe('true')
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it('adds the image to the product (no color, not main)', async () => {
    const before = adminProducts()[0].images.length
    await expectReply(await upload(formOf([['file', png()]])), 200, { ok: true })
    expect(adminProducts()[0].images).toHaveLength(before + 1)
    expect(callCount(UPLOAD_CALL)).toBe(1)
  })

  it.each([
    ['invalidImage', apiError(400, 'invalidImage', 'raw'), 400, { ok: false, message: CHECK, fieldErrors: { file: 'This file is not a JPEG, PNG or WebP image.' } }],
    [
      'a colorId field error',
      apiError(400, 'validationFailed', 'raw', { colorId: ['raw color text'] }),
      400,
      { ok: false, message: CHECK, fieldErrors: { colorId: "Choose one of the product's colors." } },
    ],
    [
      'a file field error',
      apiError(400, 'validationFailed', 'raw', { file: ['raw file text'] }),
      400,
      { ok: false, message: CHECK, fieldErrors: { file: 'Use a JPEG, PNG or WebP image of up to 5 MB.' } },
    ],
    ['imageConflict', apiError(409, 'imageConflict', 'raw'), 409, { ok: false, message: 'Please try again.' }],
    ['productNotFound', apiError(404, 'productNotFound', 'raw'), 404, { ok: false, message: 'This product no longer exists.' }],
    ['401', apiError(401, 'unauthorized', 'raw'), 401, { ok: false, message: 'Your session has ended.', sessionEnded: true }],
    ['any other error', apiError(500, 'boom', 'raw'), 502, { ok: false, message: 'Something went wrong. Please try again.' }],
  ])('maps %s without passing the API text through', async (_, answer, status, body) => {
    server.use(http.post(API_UPLOAD, () => answer))
    await expectReply(await upload(formOf([['file', png()], ['colorId', '1']])), status, body)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('maps an unreachable API to the friendly message', async () => {
    server.use(http.post(API_UPLOAD, () => HttpResponse.error()))
    await expectReply(await upload(formOf([['file', png()]])), 502, {
      ok: false,
      message: "We can't reach the store right now. Please try again in a moment.",
    })
  })

  it('answers JSON even when something unexpected fails', async () => {
    const images = await import('@/lib/api/admin/images')
    vi.spyOn(images, 'uploadImage').mockRejectedValueOnce(new TypeError('bug'))
    const response = await upload(formOf([['file', png()]]))
    expect(response.status).toBe(502)
    expect(await response.json()).toMatchObject({ ok: false })
  })

  it('logs nothing about the file, whatever happens', async () => {
    const spies = logSpies()
    await upload(formOf([['file', png(16, 'secret-name.png')]]))
    server.use(http.post(API_UPLOAD, () => apiError(400, 'invalidImage', 'raw')))
    await upload(formOf([['file', png(16, 'secret-name.png')]]))
    await upload(formOf([['file', png(16, 'secret-name.png', 'text/plain')]]))
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  })
})

describe('upload route in Arabic', () => {
  const m = ar.admin.images
  const arabicCheck = ar.errors.validationFailed

  beforeEach(() => jar.set('locale', 'ar'))

  it('refuses another origin, a bad id and an unreadable body in Arabic', async () => {
    await expectReply(await call({ headers: { origin: 'http://evil.test' } }), 403, { ok: false, message: m.messages.refused })
    await expectReply(await call({ id: 'abc' }), 404, { ok: false, message: ar.admin.products.messages.gone })
    await expectReply(await call({ headers: { 'content-length': undefined } }), 411, { ok: false, message: m.messages.unreadable })
    await expectReply(await call({ headers: { 'content-length': String(MAX_UPLOAD_BYTES + 1) } }), 413, {
      ok: false,
      message: arabicCheck,
      fieldErrors: { file: m.messages.tooLarge },
    })
  })

  it('explains bad fields in Arabic', async () => {
    await expectReply(await upload(formOf([['file', png(16, 'notes.txt', 'text/plain')], ['colorId', 'x'], ['isMain', 'maybe']])), 400, {
      ok: false,
      message: arabicCheck,
      fieldErrors: { file: m.validation.imageFile, colorId: m.validation.imageColor, isMain: m.validation.isMain },
    })
  })

  it("maps the API's answers to Arabic messages", async () => {
    server.use(http.post(API_UPLOAD, () => apiError(400, 'invalidImage', 'Bad image.')))
    await expectReply(await upload(formOf([['file', png()]])), 400, { ok: false, message: arabicCheck, fieldErrors: { file: m.messages.notImage } })
    server.use(http.post(API_UPLOAD, () => apiError(409, 'imageConflict', 'Conflict.')))
    await expectReply(await upload(formOf([['file', png()]])), 409, { ok: false, message: m.messages.tryAgain })
    server.use(http.post(API_UPLOAD, () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expectReply(await upload(formOf([['file', png()]])), 401, { ok: false, message: m.messages.sessionEnded, sessionEnded: true })
    server.use(http.post(API_UPLOAD, () => apiError(500, 'internalError', 'Unexpected.')))
    await expectReply(await upload(formOf([['file', png()]])), 502, { ok: false, message: ar.errors.generic })
    server.use(http.post(API_UPLOAD, () => HttpResponse.error()))
    await expectReply(await upload(formOf([['file', png()]])), 502, { ok: false, message: ar.errors.networkError })
  })
})
