import 'server-only'
import { cookies } from 'next/headers'
import { unstable_rethrow } from 'next/navigation'
import { SESSION_COOKIES } from '@/lib/auth/cookie-names'
import { getConfig } from '@/lib/config'
import { networkError, toApiError, unexpectedResponse } from './errors'

type QueryScalar = string | number | boolean
export type QueryValue = QueryScalar | readonly QueryScalar[] | null | undefined

export interface ApiRequest {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Record<string, QueryValue>
  body?: unknown
  /** Send the session's access token as a Bearer header. */
  auth?: boolean
  /**
   * Send this access token instead of the session cookie's: used right after login, before the
   * new cookies reach a request (specs/006-frontend-shopping/research.md R4).
   */
  accessToken?: string
  /**
   * A multipart body (image upload, specs/007-frontend-admin research R4), sent as-is so `fetch`
   * sets the `multipart/form-data` boundary. Not combined with `body`.
   */
  formData?: FormData
}

function buildUrl(baseUrl: string, path: string, query: ApiRequest['query']): URL {
  const url = new URL(`${baseUrl}${path}`)
  for (const [key, value] of Object.entries(query ?? {})) {
    const values = Array.isArray(value) ? value : [value]
    for (const item of values) {
      if (item !== undefined && item !== null && item !== '') url.searchParams.append(key, String(item))
    }
  }
  return url
}

async function buildHeaders(request: ApiRequest): Promise<Headers> {
  const headers = new Headers({ Accept: 'application/json' })
  if (request.body !== undefined) headers.set('Content-Type', 'application/json')
  if (request.accessToken) {
    headers.set('Authorization', `Bearer ${request.accessToken}`)
    return headers
  }
  if (!request.auth) return headers
  const accessToken = (await cookies()).get(SESSION_COOKIES.accessToken)?.value
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  return headers
}

async function readBody<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T
  try {
    return (await response.json()) as T
  } catch {
    throw unexpectedResponse(response.status)
  }
}

/** JSON for `body`, the form itself for `formData` (no content type: `fetch` adds the boundary). */
function requestBody(request: ApiRequest): RequestInit['body'] {
  if (request.formData) return request.formData
  return request.body === undefined ? undefined : JSON.stringify(request.body)
}

/**
 * The one server-side way to call the API (research R5). Throws `ApiError` on any failure.
 * Exactly one request per call: renewal happens in the proxy before this runs, and nothing here
 * retries, so a body (a multipart upload included) is never sent twice.
 */
export async function apiFetch<T>(path: string, request: ApiRequest = {}): Promise<T> {
  if (request.formData && request.body !== undefined) {
    throw new Error('apiFetch: use either body or formData, not both.')
  }
  const url = buildUrl(getConfig().apiBaseUrl, path, request.query)
  const init: RequestInit = {
    method: request.method ?? 'GET',
    headers: await buildHeaders(request),
    body: requestBody(request),
    cache: 'no-store',
  }

  let response: Response
  try {
    response = await fetch(url, init)
  } catch (error) {
    // Next.js signals dynamic rendering (and notFound/redirect) by throwing; let those through.
    unstable_rethrow(error)
    throw networkError()
  }

  if (!response.ok) throw await toApiError(response)
  return readBody<T>(response)
}
