// Image helpers (research R9). Pure, so Client Components (the product gallery) can use them;
// Server Components pass the configured images base URL in.

export const PLACEHOLDER_IMAGE = '/placeholder.svg'

/** `sizes` for product cards: 2 columns on phones, 3 from `sm`, 4 from `lg`. */
export const CARD_SIZES = '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw'

/** `sizes` for the product page gallery: full width on phones, half from `lg`. */
export const GALLERY_SIZES = '(min-width: 1024px) 50vw, 100vw'

/** Absolute URL of an API image path, or the local placeholder when there is no image. */
export function imageSrc(url: string | null | undefined, imagesBaseUrl: string): string {
  if (!url) return PLACEHOLDER_IMAGE
  if (/^https?:\/\//i.test(url)) return url
  return `${imagesBaseUrl}${url.startsWith('/') ? '' : '/'}${url}`
}

/** The product with every color image URL made absolute (done on the server before client rendering). */
export function withAbsoluteImageUrls<T extends { colors: { images: { url: string }[] }[] }>(
  product: T,
  imagesBaseUrl: string,
): T {
  return {
    ...product,
    colors: product.colors.map((color) => ({
      ...color,
      images: color.images.map((image) => ({ ...image, url: imageSrc(image.url, imagesBaseUrl) })),
    })),
  }
}

/** The placeholder is a local SVG and is served as-is (next/image `unoptimized`). */
export function isPlaceholder(src: string): boolean {
  return src === PLACEHOLDER_IMAGE
}

/** Alt text: "<product> – <color>", or the product name when no color applies. */
export function imageAlt(productName: string, colorName?: string): string {
  return colorName ? `${productName} – ${colorName}` : productName
}
