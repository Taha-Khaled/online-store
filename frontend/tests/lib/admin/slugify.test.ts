import { describe, expect, it } from 'vitest'
import { childCategorySlug, isSlug, RESERVED_PRODUCT_SLUGS, slugify } from '@/lib/admin/slugify'

describe('slugify (mirrors backend SlugRules.FromName)', () => {
  it.each([
    ['Test Hoodie', 'test-hoodie'],
    ['Classic Cotton T-Shirt', 'classic-cotton-t-shirt'],
    ['Café Crème', 'cafe-creme'],
    ['  Café  Crème--Tee  ', 'cafe-creme-tee'],
    ['!!Hello, World!!', 'hello-world'],
    ['Air Max 90', 'air-max-90'],
    // ß is not an ASCII letter, so it separates words, exactly as the backend does.
    ['ÜBER  größe', 'uber-gro-e'],
    ['UPPER lower', 'upper-lower'],
  ])('%j → %j', (name, slug) => {
    expect(slugify(name)).toBe(slug)
  })

  it.each(['!!!', '', '   ', '---', '日本'])('gives no slug for %j (the form refuses it)', (name) => {
    expect(slugify(name)).toBe('')
  })
})

describe('childCategorySlug (mirrors SlugRules.ForChildCategory)', () => {
  it('joins the parent slug and the child name (AC 9: men-hoodies)', () => {
    expect(childCategorySlug('men', 'Hoodies')).toBe('men-hoodies')
    expect(childCategorySlug('women', 'Wide Leg Trousers')).toBe('women-wide-leg-trousers')
  })

  it('is empty when the child name gives no slug', () => {
    expect(childCategorySlug('men', '***')).toBe('')
  })
})

describe('isSlug', () => {
  it.each(['test-hoodie', 'a', 'air-max-90', 'a'.repeat(200)])('accepts %j', (value) => {
    expect(isSlug(value)).toBe(true)
  })

  it.each(['', '-a', 'a-', 'a--b', 'A-b', 'a b', 'café', 'a'.repeat(201)])('refuses %j', (value) => {
    expect(isSlug(value)).toBe(false)
  })
})

describe('RESERVED_PRODUCT_SLUGS', () => {
  it('reserves filters', () => {
    expect(RESERVED_PRODUCT_SLUGS).toEqual(['filters'])
  })
})
