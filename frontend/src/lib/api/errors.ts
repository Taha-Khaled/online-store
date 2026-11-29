import 'server-only'
import type { ApiErrorBody } from './types'

interface ApiErrorInit {
  status: number
  code: string
  message: string
  fieldErrors?: Record<string, string>
  details?: unknown
}

/** A failed API call: the API's error shape, or `unexpected` / `networkError` when there is none. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  /** First message per field, keyed by the API's camelCase field name. */
  readonly fieldErrors: Record<string, string>
  readonly details: unknown

  constructor(init: ApiErrorInit) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.code = init.code
    this.fieldErrors = init.fieldErrors ?? {}
    this.details = init.details
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

export function networkError(): ApiError {
  return new ApiError({ status: 0, code: 'networkError', message: 'The API could not be reached.' })
}

export function unexpectedResponse(status: number): ApiError {
  return new ApiError({ status, code: 'unexpected', message: `Unexpected API response (${status}).` })
}

function isErrorBody(body: unknown): body is ApiErrorBody {
  if (typeof body !== 'object' || body === null) return false
  const { code, message } = body as Record<string, unknown>
  return typeof code === 'string' && typeof message === 'string'
}

function firstMessages(errors: ApiErrorBody['errors']): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [field, messages] of Object.entries(errors ?? {})) {
    if (Array.isArray(messages) && typeof messages[0] === 'string') result[field] = messages[0]
  }
  return result
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return undefined
  }
}

export async function toApiError(response: Response): Promise<ApiError> {
  const body = await readJson(response)
  if (!isErrorBody(body)) return unexpectedResponse(response.status)
  return new ApiError({
    status: response.status,
    code: body.code,
    message: body.message,
    fieldErrors: firstMessages(body.errors),
    details: body.details,
  })
}
