import { describe, expect, it } from 'vitest'
import { navigateTo } from '@/lib/browser/navigate'

describe('navigateTo', () => {
  it('loads the address in the window', () => {
    navigateTo('#images')
    expect(window.location.hash).toBe('#images')
  })
})
