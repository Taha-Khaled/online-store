import { describe, expect, it } from 'vitest'
import { firstParam } from '@/lib/search-params'

describe('firstParam', () => {
  it('returns a single value, the first of several, or undefined', () => {
    expect(firstParam('/account')).toBe('/account')
    expect(firstParam(['/a', '/b'])).toBe('/a')
    expect(firstParam([])).toBeUndefined()
    expect(firstParam(undefined)).toBeUndefined()
  })
})
