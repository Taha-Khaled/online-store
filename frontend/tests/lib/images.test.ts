import { describe, expect, it } from 'vitest'
import { imageAlt, imageSrc, isPlaceholder, PLACEHOLDER_IMAGE, withAbsoluteImageUrls } from '@/lib/images'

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

describe('withAbsoluteImageUrls', () => {
  it('makes every color image absolute without changing anything else', () => {
    const product = {
      name: 'Tee',
      colors: [
        { name: 'Black', images: [{ url: '/images/products/tee-black.jpg', isMain: true }] },
        { name: 'White', images: [] },
      ],
    }
    expect(withAbsoluteImageUrls(product, BASE)).toEqual({
      name: 'Tee',
      colors: [
        { name: 'Black', images: [{ url: 'http://api.test/images/products/tee-black.jpg', isMain: true }] },
        { name: 'White', images: [] },
      ],
    })
    expect(product.colors[0].images[0].url).toBe('/images/products/tee-black.jpg')
  })
})
