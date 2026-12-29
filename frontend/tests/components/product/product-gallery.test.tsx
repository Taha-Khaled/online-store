import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ProductGallery } from '@/components/product/product-gallery'
import { renderWithI18n } from '../../helpers/i18n'

const BASE = 'http://api.test/images/products'

function mainSrc() {
  return decodeURIComponent(screen.getByRole('img', { name: /–/ }).getAttribute('src') ?? '')
}

describe('ProductGallery in Arabic', () => {
  it('names the thumbnails in Arabic', () => {
    renderWithI18n(
      <ProductGallery
        productName="Tee"
        colorName="Black"
        images={[
          { url: `${BASE}/a.jpg`, isMain: true },
          { url: `${BASE}/b.jpg`, isMain: false },
        ]}
      />,
      'ar',
    )
    expect(screen.getByRole('list', { name: 'صور المنتج' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'اعرض صورة 2 من 2' })).toBeInTheDocument()
  })
})

describe('ProductGallery', () => {
  it('shows the main image with "<product> – <color>" as alt', () => {
    render(
      <ProductGallery
        productName="Classic Cotton T-Shirt"
        colorName="White"
        images={[{ url: `${BASE}/classic-cotton-t-shirt-white.jpg`, isMain: true }]}
      />,
    )
    expect(screen.getByRole('img', { name: 'Classic Cotton T-Shirt – White' })).toBeInTheDocument()
    expect(mainSrc()).toContain('classic-cotton-t-shirt-white.jpg')
    expect(screen.queryByRole('list', { name: 'Product images' })).not.toBeInTheDocument()
  })

  it('preloads the main image', () => {
    render(<ProductGallery productName="Tee" colorName="Black" images={[{ url: `${BASE}/tee-black.jpg`, isMain: true }]} />)
    expect(screen.getByRole('img', { name: 'Tee – Black' })).not.toHaveAttribute('loading', 'lazy')
  })

  it('puts the main image first and switches with the thumbnails', async () => {
    render(
      <ProductGallery
        productName="Tee"
        colorName="Black"
        images={[
          { url: `${BASE}/tee-black-back.jpg`, isMain: false },
          { url: `${BASE}/tee-black.jpg`, isMain: true },
        ]}
      />,
    )
    expect(mainSrc()).toContain('tee-black.jpg')
    const second = screen.getByRole('button', { name: 'Show image 2 of 2' })
    expect(screen.getByRole('button', { name: 'Show image 1 of 2' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(second)
    expect(second).toHaveAttribute('aria-pressed', 'true')
    expect(mainSrc()).toContain('tee-black-back.jpg')
    expect(screen.getByRole('img', { name: 'Tee – Black' })).toHaveAttribute('loading', 'lazy')
  })

  it('shows the placeholder when the color has no images', () => {
    render(<ProductGallery productName="Tee" colorName="Navy" images={[]} />)
    expect(screen.getByRole('img', { name: 'Tee – Navy' })).toHaveAttribute('src', '/placeholder.svg')
  })

  it('stays on a valid image when the list gets shorter', async () => {
    const { rerender } = render(
      <ProductGallery
        productName="Tee"
        colorName="Black"
        images={[
          { url: `${BASE}/a.jpg`, isMain: true },
          { url: `${BASE}/b.jpg`, isMain: false },
        ]}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Show image 2 of 2' }))
    rerender(<ProductGallery productName="Tee" colorName="Black" images={[{ url: `${BASE}/a.jpg`, isMain: true }]} />)
    expect(mainSrc()).toContain('a.jpg')
  })
})
