// @vitest-environment node
import { delay, http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renewSession, resetRenewalState, RESULT_TTL_MS } from '@/lib/auth/renewal'
import { authResponse, customerUser } from '../../fixtures/auth'
import { apiError } from '../../msw/handlers'
import { server } from '../../msw/server'

const REFRESH = 'http://api.test/api/auth/refresh'

/** A refresh endpoint that takes 50 ms, counts its calls and rotates the token. */
function slowRefresh(respond: () => Response | Promise<Response> = () => HttpResponse.json(authResponse(customerUser, { refreshToken: 'rt-new' }))) {
  const calls: unknown[] = []
  server.use(
    http.post(REFRESH, async ({ request }) => {
      calls.push(await request.json())
      await delay(50)
      return respond()
    }),
  )
  return calls
}

beforeEach(() => resetRenewalState())
afterEach(() => vi.useRealTimers())

describe('renewSession — single refresh per refresh token (FR-008, AC12)', () => {
  it('makes exactly one refresh call for 10 parallel callers and gives them all the same result', async () => {
    const calls = slowRefresh()
    const results = await Promise.all(Array.from({ length: 10 }, () => renewSession('rt-old')))
    expect(calls).toEqual([{ refreshToken: 'rt-old' }])
    expect(new Set(results).size).toBe(1)
    expect(results[0]).toMatchObject({ kind: 'renewed', auth: { refreshToken: 'rt-new', user: customerUser } })
  })

  it('serves a caller that arrives with the old token just after the renewal from the 30 s cache', async () => {
    const calls = slowRefresh()
    const first = await renewSession('rt-old')
    const late = await renewSession('rt-old')
    expect(calls).toHaveLength(1)
    expect(late).toBe(first)
  })

  it('refreshes again once the cached result is older than 30 s', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const calls = slowRefresh()
    await renewSession('rt-old')
    vi.setSystemTime(Date.now() + RESULT_TTL_MS - 1)
    await renewSession('rt-old')
    expect(calls).toHaveLength(1)
    vi.setSystemTime(Date.now() + 2)
    await renewSession('rt-old')
    expect(calls).toHaveLength(2)
  })

  it('treats different refresh tokens (other users, the new token) separately', async () => {
    const calls = slowRefresh()
    await Promise.all([renewSession('rt-a'), renewSession('rt-b'), renewSession('rt-a')])
    expect(calls).toHaveLength(2)
    expect(calls).toEqual(expect.arrayContaining([{ refreshToken: 'rt-a' }, { refreshToken: 'rt-b' }]))
    await renewSession('rt-new')
    expect(calls).toHaveLength(3)
  })

  it.each([
    [401, 'invalidRefreshToken'],
    [400, 'validationFailed'],
  ])('shares and caches a rejection (%i %s) without retrying', async (status, code) => {
    const calls = slowRefresh(() => apiError(status, code, 'Rejected.'))
    const results = await Promise.all(Array.from({ length: 5 }, () => renewSession('rt-revoked')))
    expect(results.every((result) => result.kind === 'rejected')).toBe(true)
    await renewSession('rt-revoked')
    expect(calls).toHaveLength(1)
  })

  it.each([
    ['a server error', () => apiError(500, 'internalError', 'Unexpected error.')],
    ['a network error', () => HttpResponse.error()],
  ])('reports %s as failed, shares it with concurrent callers, and does not cache it', async (_case, respond) => {
    const calls = slowRefresh(respond)
    const results = await Promise.all([renewSession('rt-old'), renewSession('rt-old')])
    expect(results).toEqual([{ kind: 'failed' }, { kind: 'failed' }])
    expect(calls).toHaveLength(1)

    slowRefresh()
    await expect(renewSession('rt-old')).resolves.toMatchObject({ kind: 'renewed' })
  })

  it('reports an unexpected exception as failed', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => {
      throw new Error('socket hang up')
    })
    await expect(renewSession('rt-old')).resolves.toEqual({ kind: 'failed' })
  })
})
