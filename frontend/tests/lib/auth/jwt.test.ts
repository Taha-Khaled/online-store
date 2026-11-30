import { describe, expect, it } from 'vitest'
import { readExpiry } from '@/lib/auth/jwt'
import { fakeJwt } from '../../fixtures/auth'

describe('readExpiry', () => {
  it('reads exp from the payload', () => {
    expect(readExpiry(fakeJwt({ sub: '2', exp: 1_900_000_000 }))).toBe(1_900_000_000)
  })

  it('decodes base64url payloads with non-ASCII text', () => {
    expect(readExpiry(fakeJwt({ name: 'نور ✓', exp: 42 }))).toBe(42)
  })

  it.each([
    ['missing token', undefined],
    ['empty token', ''],
    ['no payload segment', 'header-only'],
    ['payload is not base64 JSON', 'a.!!!.c'],
    ['payload is JSON null', `a.${Buffer.from('null').toString('base64url')}.c`],
    ['no exp claim', fakeJwt({ sub: '2' })],
    ['exp is not a number', fakeJwt({ exp: '123' })],
  ])('returns null for %s', (_case, token) => {
    expect(readExpiry(token)).toBeNull()
  })
})
