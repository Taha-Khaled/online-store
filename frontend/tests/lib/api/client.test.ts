// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from '@/lib/api/client'
import { ApiError, isApiError } from '@/lib/api/errors'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'
import { server } from '../../msw/server'

let jar: CookieJar

vi.mock('next/headers', () => ({ cookies: async () => jar }))

const API = 'http://api.test'

async function captureRequest(): Promise<{ request: () => Request }> {
  let captured: Request | undefined
  server.use(
    http.all(`${API}/api/echo`, ({ request }) => {
      captured = request.clone()
      return HttpResponse.json({ ok: true })
    }),
  )
  return { request: () => captured! }
}

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    if (isApiError(error)) return error
    throw error
  }
  throw new Error('expected the call to fail')
}

beforeEach(() => {
  jar = createCookieJar()
})

describe('apiFetch', () => {
  it('returns the parsed JSON body', async () => {
    await expect(apiFetch('/api/categories')).resolves.toHaveLength(3)
  })

  it('writes arrays as repeated keys and skips empty values', async () => {
    const { request } = await captureRequest()
    await apiFetch('/api/echo', {
      query: { color: ['Black', 'White'], size: [], search: '', page: 2, featured: true, sort: undefined, x: null },
    })
    const url = new URL(request().url)
    expect(url.searchParams.getAll('color')).toEqual(['Black', 'White'])
    expect(url.search).toBe('?color=Black&color=White&page=2&featured=true')
  })

  it('sends a JSON body with its content type', async () => {
    const { request } = await captureRequest()
    await apiFetch('/api/echo', { method: 'POST', body: { email: 'a@b.c' } })
    expect(request().method).toBe('POST')
    expect(request().headers.get('content-type')).toBe('application/json')
    await expect(request().json()).resolves.toEqual({ email: 'a@b.c' })
  })

  it('adds the Bearer header from the access cookie when auth is requested', async () => {
    jar = createCookieJar({ store_at: 'token-1' })
    const { request } = await captureRequest()
    await apiFetch('/api/echo', { auth: true })
    expect(request().headers.get('authorization')).toBe('Bearer token-1')
  })

  it('sends an explicit access token instead of the access cookie', async () => {
    jar = createCookieJar({ store_at: 'cookie-token' })
    const { request } = await captureRequest()
    await apiFetch('/api/echo', { auth: true, accessToken: 'fresh-token' })
    expect(request().headers.get('authorization')).toBe('Bearer fresh-token')
  })

  it('sends an explicit access token even when there is no session cookie', async () => {
    const { request } = await captureRequest()
    await apiFetch('/api/echo', { accessToken: 'fresh-token' })
    expect(request().headers.get('authorization')).toBe('Bearer fresh-token')
  })

  it('sends no Authorization header without auth, or when there is no access cookie', async () => {
    jar = createCookieJar({ store_at: 'token-1' })
    const first = await captureRequest()
    await apiFetch('/api/echo')
    expect(first.request().headers.get('authorization')).toBeNull()

    jar = createCookieJar()
    const second = await captureRequest()
    await apiFetch('/api/echo', { auth: true })
    expect(second.request().headers.get('authorization')).toBeNull()
  })

  it('sends a JSON call exactly as before the multipart option (006 → 007 regression)', async () => {
    jar = createCookieJar({ store_at: 'token-1' })
    await captureRequest()
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    await apiFetch('/api/echo', { method: 'POST', body: { a: 1 }, auth: true })
    expect(fetchSpy).toHaveBeenCalledOnce()
    const [url, init] = fetchSpy.mock.calls[0] as [URL, RequestInit]
    expect(String(url)).toBe(`${API}/api/echo`)
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"a":1}')
    expect(init.cache).toBe('no-store')
    expect(Object.fromEntries(new Headers(init.headers))).toEqual({
      accept: 'application/json',
      'content-type': 'application/json',
      authorization: 'Bearer token-1',
    })
    fetchSpy.mockRestore()
  })

  describe('multipart (formData)', () => {
    function uploadForm() {
      const form = new FormData()
      form.append('file', new File([new Uint8Array([137, 80, 78, 71])], 'a.png', { type: 'image/png' }))
      form.append('colorId', '3')
      form.append('isMain', 'true')
      return form
    }

    it('sends the form with a multipart boundary, the Bearer token and no JSON content type', async () => {
      jar = createCookieJar({ store_at: 'token-1' })
      let seen: { contentType: string | null; authorization: string | null; file?: File; colorId?: string; isMain?: string } = {
        contentType: null,
        authorization: null,
      }
      server.use(
        http.post(`${API}/api/upload`, async ({ request }) => {
          const form = await request.formData()
          seen = {
            contentType: request.headers.get('content-type'),
            authorization: request.headers.get('authorization'),
            file: form.get('file') as File,
            colorId: String(form.get('colorId')),
            isMain: String(form.get('isMain')),
          }
          return HttpResponse.json({ id: 1 }, { status: 201 })
        }),
      )
      await expect(apiFetch('/api/upload', { method: 'POST', formData: uploadForm(), auth: true })).resolves.toEqual({ id: 1 })
      expect(seen.contentType).toMatch(/^multipart\/form-data; boundary=/)
      expect(seen.authorization).toBe('Bearer token-1')
      expect(seen.file?.name).toBe('a.png')
      expect(seen.file?.size).toBe(4)
      expect(seen).toMatchObject({ colorId: '3', isMain: 'true' })
    })

    it('refuses body and formData together without sending anything', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch')
      await expect(apiFetch('/api/upload', { method: 'POST', body: {}, formData: uploadForm() })).rejects.toThrow(
        'use either body or formData',
      )
      expect(fetchSpy).not.toHaveBeenCalled()
      fetchSpy.mockRestore()
    })

    it('never resends the body: a 401 is one request and an ApiError, with no renewal or retry here', async () => {
      let requests = 0
      server.use(
        http.post(`${API}/api/upload`, () => {
          requests += 1
          return HttpResponse.json({ code: 'unauthorized', message: 'Authentication is required.' }, { status: 401 })
        }),
      )
      const error = await caught(apiFetch('/api/upload', { method: 'POST', formData: uploadForm(), auth: true }))
      expect(error).toMatchObject({ status: 401, code: 'unauthorized' })
      expect(requests).toBe(1)
    })

    it('never resends the body after a network failure either', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))
      const error = await caught(apiFetch('/api/upload', { method: 'POST', formData: uploadForm(), auth: true }))
      expect(error.code).toBe('networkError')
      expect(fetchSpy).toHaveBeenCalledOnce()
      fetchSpy.mockRestore()
    })
  })

  it('returns undefined for 204 No Content', async () => {
    await expect(apiFetch('/api/auth/logout', { method: 'POST', body: { refreshToken: 'x' } })).resolves.toBeUndefined()
  })

  it('maps the API error shape, keeping the first message per field and the details', async () => {
    server.use(
      http.post(`${API}/api/auth/register`, () =>
        HttpResponse.json(
          {
            code: 'validationFailed',
            message: 'One or more fields are invalid.',
            errors: { email: ['Email is required.', 'Second.'], phone: [] },
            details: { hint: 1 },
          },
          { status: 400 },
        ),
      ),
    )
    const error = await caught(apiFetch('/api/auth/register', { method: 'POST', body: {} }))
    expect(error).toMatchObject({
      status: 400,
      code: 'validationFailed',
      message: 'One or more fields are invalid.',
      fieldErrors: { email: 'Email is required.' },
      details: { hint: 1 },
    })
  })

  it('maps an error without the API shape to unexpected', async () => {
    server.use(http.get(`${API}/api/echo`, () => new HttpResponse('<html>bad gateway</html>', { status: 502 })))
    const error = await caught(apiFetch('/api/echo'))
    expect(error).toMatchObject({ status: 502, code: 'unexpected', fieldErrors: {} })
  })

  it('maps a JSON error body that is not the error shape to unexpected', async () => {
    server.use(http.get(`${API}/api/echo`, () => HttpResponse.json({ title: 'x' }, { status: 500 })))
    await expect(caught(apiFetch('/api/echo'))).resolves.toMatchObject({ code: 'unexpected' })
  })

  it('maps a success response that is not JSON to unexpected', async () => {
    server.use(http.get(`${API}/api/echo`, () => new HttpResponse('not json', { status: 200 })))
    await expect(caught(apiFetch('/api/echo'))).resolves.toMatchObject({ status: 200, code: 'unexpected' })
  })

  it("lets Next.js's internal dynamic-rendering error through instead of reporting a network error", async () => {
    const { DynamicServerError } = await import('next/dist/client/components/hooks-server-context')
    const signal = new DynamicServerError('Route / couldn’t be rendered statically')
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(signal)
    await expect(apiFetch('/api/echo')).rejects.toBe(signal)
  })

  it('maps a network failure to networkError', async () => {
    server.use(http.get(`${API}/api/echo`, () => HttpResponse.error()))
    await expect(caught(apiFetch('/api/echo'))).resolves.toMatchObject({ status: 0, code: 'networkError' })
  })
})
