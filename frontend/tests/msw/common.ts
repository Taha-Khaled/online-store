import { HttpResponse } from 'msw'
import { TEST_API_BASE_URL } from '../helpers/env'

export const api = (path: string) => `${TEST_API_BASE_URL}${path}`

const callCounts = new Map<string, number>()

/** Number of requests the default handler for `route` (e.g. 'POST /api/auth/refresh') received. */
export function callCount(route: string) {
  return callCounts.get(route) ?? 0
}

export function resetCallCounts() {
  callCounts.clear()
}

export function count(route: string) {
  callCounts.set(route, callCount(route) + 1)
}

export const apiError = (
  status: number,
  code: string,
  message: string,
  errors?: Record<string, string[]>,
  details?: unknown,
) => HttpResponse.json({ code, message, ...(errors ? { errors } : {}), ...(details ? { details } : {}) }, { status })

export function hasBearer(request: Request): boolean {
  return request.headers.get('authorization')?.startsWith('Bearer ') ?? false
}

export const unauthorized = () => apiError(401, 'unauthorized', 'Authentication is required.')
