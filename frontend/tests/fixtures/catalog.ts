// Seed-like catalog data (specs/001-database/spec.md "Seed Data"), shaped like the 002 API contract.
// Types are written inline so the fixtures do not depend on src/lib/api/types.ts.

export const COLORS = {
  Black: '#000000',
  White: '#FFFFFF',
  Navy: '#1F2A44',
  Gray: '#8E8E8E',
  Beige: '#D8C8A8',
  Red: '#C0392B',
  Blue: '#2E6DB4',
  Brown: '#6B4423',
} as const

export type ColorName = keyof typeof COLORS

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '38', '39', '40', '41', '42', '43', '44', '45']

export const categories = [
  {
    name: 'Men',
    slug: 'men',
    children: [
      { name: 'T-Shirts', slug: 'men-t-shirts' },
      { name: 'Shirts', slug: 'men-shirts' },
      { name: 'Pants', slug: 'men-pants' },
    ],
  },
  {
    name: 'Women',
    slug: 'women',
    children: [
      { name: 'Dresses', slug: 'women-dresses' },
      { name: 'Tops', slug: 'women-tops' },
      { name: 'Pants', slug: 'women-pants' },
    ],
  },
  {
    name: 'Shoes',
    slug: 'shoes',
    children: [
      { name: 'Sneakers', slug: 'shoes-sneakers' },
      { name: 'Formal', slug: 'shoes-formal' },
      { name: 'Sandals', slug: 'shoes-sandals' },
    ],
  },
]

interface SeedProduct {
  id: number
  name: string
  categorySlug: string
  price: number
  isFeatured: boolean
  colors: ColorName[]
  sizes: string[]
}

function sizeRange(from: string, to: string) {
  return SIZE_ORDER.slice(SIZE_ORDER.indexOf(from), SIZE_ORDER.indexOf(to) + 1)
}

const seedProducts: SeedProduct[] = [
  { id: 1, name: 'Classic Cotton T-Shirt', categorySlug: 'men-t-shirts', price: 350, isFeatured: true, colors: ['Black', 'White', 'Navy'], sizes: sizeRange('S', 'XL') },
  { id: 2, name: 'Graphic Oversized Tee', categorySlug: 'men-t-shirts', price: 450, isFeatured: false, colors: ['Black', 'Gray'], sizes: sizeRange('S', 'XXL') },
  { id: 3, name: 'Oxford Button-Down Shirt', categorySlug: 'men-shirts', price: 750, isFeatured: true, colors: ['White', 'Blue'], sizes: sizeRange('S', 'XL') },
  { id: 4, name: 'Linen Summer Shirt', categorySlug: 'men-shirts', price: 850, isFeatured: false, colors: ['Beige', 'White'], sizes: sizeRange('M', 'XL') },
  { id: 5, name: 'Slim Fit Chinos', categorySlug: 'men-pants', price: 900, isFeatured: false, colors: ['Beige', 'Navy', 'Black'], sizes: sizeRange('S', 'XL') },
  { id: 6, name: 'Classic Denim Jeans', categorySlug: 'men-pants', price: 1100, isFeatured: true, colors: ['Blue', 'Black'], sizes: sizeRange('S', 'XXL') },
  { id: 7, name: 'Floral Midi Dress', categorySlug: 'women-dresses', price: 1250, isFeatured: true, colors: ['Red', 'Navy'], sizes: sizeRange('XS', 'L') },
  { id: 8, name: 'Casual Shirt Dress', categorySlug: 'women-dresses', price: 1050, isFeatured: false, colors: ['Beige', 'Black'], sizes: sizeRange('S', 'L') },
  { id: 9, name: 'Basic Ribbed Top', categorySlug: 'women-tops', price: 300, isFeatured: false, colors: ['White', 'Black', 'Beige'], sizes: sizeRange('XS', 'L') },
  { id: 10, name: 'Satin Blouse', categorySlug: 'women-tops', price: 650, isFeatured: false, colors: ['White', 'Red'], sizes: sizeRange('S', 'L') },
  { id: 11, name: 'Wide Leg Trousers', categorySlug: 'women-pants', price: 950, isFeatured: true, colors: ['Black', 'Beige'], sizes: sizeRange('XS', 'L') },
  { id: 12, name: 'High Waist Jeans', categorySlug: 'women-pants', price: 1050, isFeatured: false, colors: ['Blue'], sizes: sizeRange('XS', 'XL') },
  { id: 13, name: 'Everyday White Sneakers', categorySlug: 'shoes-sneakers', price: 1600, isFeatured: true, colors: ['White'], sizes: sizeRange('38', '45') },
  { id: 14, name: 'Running Shoes', categorySlug: 'shoes-sneakers', price: 1900, isFeatured: false, colors: ['Black', 'Gray'], sizes: sizeRange('39', '45') },
  { id: 15, name: 'Leather Derby Shoes', categorySlug: 'shoes-formal', price: 2200, isFeatured: false, colors: ['Black', 'Brown'], sizes: sizeRange('40', '45') },
  { id: 16, name: 'Classic Loafers', categorySlug: 'shoes-formal', price: 1800, isFeatured: false, colors: ['Brown', 'Black'], sizes: sizeRange('40', '44') },
  { id: 17, name: 'Leather Sandals', categorySlug: 'shoes-sandals', price: 700, isFeatured: false, colors: ['Brown', 'Black'], sizes: sizeRange('38', '44') },
  { id: 18, name: 'Everyday Slides', categorySlug: 'shoes-sandals', price: 400, isFeatured: false, colors: ['Black', 'White'], sizes: sizeRange('38', '45') },
]

/** Final seeded stock that differs from the normal 8–20 (001 "Special stock values"). */
const SPECIAL_STOCK: Record<string, number> = {
  'Classic Cotton T-Shirt/Black/M': 1,
  'Classic Cotton T-Shirt/White/L': 0,
  'Floral Midi Dress/Red/S': 2,
  'Everyday White Sneakers/White/42': 0,
  'Everyday White Sneakers/White/43': 3,
  'Leather Derby Shoes/Brown/44': 1,
}

export function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

function categoryOf(slug: string) {
  for (const parent of categories) {
    const child = parent.children.find((c) => c.slug === slug)
    if (child) return { name: child.name, slug: child.slug, parentName: parent.name, parentSlug: parent.slug }
  }
  throw new Error(`Unknown fixture category ${slug}`)
}

function imageUrl(product: SeedProduct, color: ColorName) {
  return `/images/products/${slugify(product.name)}-${color.toLowerCase()}.jpg`
}

function stockOf(product: SeedProduct, color: ColorName, size: string) {
  return SPECIAL_STOCK[`${product.name}/${color}/${size}`] ?? 10
}

function toSummary(product: SeedProduct) {
  return {
    id: product.id,
    name: product.name,
    slug: slugify(product.name),
    price: product.price,
    categoryName: categoryOf(product.categorySlug).name,
    isFeatured: product.isFeatured,
    mainImageUrl: imageUrl(product, product.colors[0]),
    colors: product.colors.map((name) => ({ name, hexCode: COLORS[name] })),
    inStock: true,
  }
}

function toDetails(product: SeedProduct) {
  const category = categoryOf(product.categorySlug)
  const colorIds = product.colors.map((name) => Object.keys(COLORS).indexOf(name) + 1)
  const sizeIds = product.sizes.map((name) => SIZE_ORDER.indexOf(name) + 1)
  let variantId = product.id * 100
  return {
    id: product.id,
    name: product.name,
    slug: slugify(product.name),
    description: `${product.name} from the seed catalog.`,
    price: product.price,
    category: { name: category.name, slug: category.slug, parentName: category.parentName },
    colors: product.colors.map((name, i) => ({
      id: colorIds[i],
      name,
      hexCode: COLORS[name],
      images: [{ url: imageUrl(product, name), isMain: true }],
    })),
    sizes: product.sizes.map((name, i) => ({ id: sizeIds[i], name })),
    variants: product.colors.flatMap((color, ci) =>
      product.sizes.map((size, si) => {
        const stock = stockOf(product, color, size)
        variantId += 1
        return {
          id: variantId,
          colorId: colorIds[ci],
          sizeId: sizeIds[si],
          sku: `P${String(product.id).padStart(3, '0')}-${color.toUpperCase()}-${size}`,
          inStock: stock > 0,
          maxQuantity: Math.min(stock, 5),
        }
      }),
    ),
  }
}

export const productSummaries = seedProducts.map(toSummary)

export function productCategorySlugs(slug: string) {
  const product = seedProducts.find((p) => slugify(p.name) === slug)
  if (!product) return []
  const category = categoryOf(product.categorySlug)
  return [category.slug, category.parentSlug]
}

export function productDetails(slug: string) {
  const product = seedProducts.find((p) => slugify(p.name) === slug)
  return product ? toDetails(product) : undefined
}

export const classicTShirt = toDetails(seedProducts[0])

export function filterOptions(categorySlug?: string) {
  const inScope = seedProducts.filter(
    (p) => !categorySlug || productCategorySlugs(slugify(p.name)).includes(categorySlug),
  )
  const colorNames = [...new Set(inScope.flatMap((p) => p.colors))].sort()
  const sizeNames = SIZE_ORDER.filter((s) => inScope.some((p) => p.sizes.includes(s)))
  const prices = inScope.map((p) => p.price)
  return {
    colors: colorNames.map((name) => ({ name, hexCode: COLORS[name] })),
    sizes: sizeNames.map((name) => ({ name })),
    minPrice: prices.length ? Math.min(...prices) : null,
    maxPrice: prices.length ? Math.max(...prices) : null,
  }
}

export function categoryExists(slug: string) {
  return categories.some((p) => p.slug === slug || p.children.some((c) => c.slug === slug))
}
