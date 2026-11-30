import { describe, expect, it } from 'vitest'
import { metaDescription } from '@/lib/seo'

describe('metaDescription', () => {
  it('keeps a short description, flattening whitespace', () => {
    expect(metaDescription('  Soft cotton.\n\nRegular   fit. ')).toBe('Soft cotton. Regular fit.')
  })

  it('keeps exactly 160 characters as they are', () => {
    const text = 'a'.repeat(160)
    expect(metaDescription(text)).toBe(text)
  })

  it('cuts a long description at a word boundary and adds an ellipsis', () => {
    const text = `${'word '.repeat(40)}end`
    const result = metaDescription(text)
    expect(result.length).toBeLessThanOrEqual(160)
    expect(result.endsWith('word…')).toBe(true)
  })

  it('cuts inside a single very long word when there is no space', () => {
    const result = metaDescription('x'.repeat(300))
    expect(result).toBe(`${'x'.repeat(159)}…`)
  })
})
