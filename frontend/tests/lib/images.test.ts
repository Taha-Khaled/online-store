import { describe, expect, it } from 'vitest'
import { imageAlt, imageSrc, isPlaceholder, PLACEHOLDER_IMAGE } from '@/lib/images'

const BASE = 'http://api.test'

describe('imageSrc', () => {
  it('makes an API image path absolute', () => {
    expect(imageSrc('/images/products/classic-cotton-t-shirt-black.jpg', BASE)).toBe(
      'http://api.test/images/products/classic-cotton-t-shirt-black.jpg',
    )
  })

  it('adds the missing slash of a relative path', () => {
    expect(imageSrc('images/uploads/a.png', BASE)).toBe('http://api.test/images/uploads/a.png')
  })

  it('keeps an absolute URL as it is', () => {
    expect(imageSrc('https://cdn.example.com/a.jpg', BASE)).toBe('https://cdn.example.com/a.jpg')
  })

  it.each([null, undefined, ''])('uses the placeholder for %s', (url) => {
    expect(imageSrc(url, BASE)).toBe(PLACEHOLDER_IMAGE)
    expect(isPlaceholder(imageSrc(url, BASE))).toBe(true)
  })

  it('does not treat a real image as the placeholder', () => {
    expect(isPlaceholder(imageSrc('/images/x.jpg', BASE))).toBe(false)
  })
})

describe('imageAlt', () => {
  it('joins product and color names with an en dash', () => {
    expect(imageAlt('Classic Cotton T-Shirt', 'White')).toBe('Classic Cotton T-Shirt – White')
  })

  it('uses the product name alone when no color applies', () => {
    expect(imageAlt('Classic Cotton T-Shirt')).toBe('Classic Cotton T-Shirt')
  })
})
