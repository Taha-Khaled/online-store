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
