// API types, written by hand from specs/002-backend-core/contracts/api.md
// (specs/005-frontend-store/data-model.md "API types"). Dates are ISO 8601 UTC strings.

export type UserRole = 'Customer' | 'Admin'

export interface AuthUser {
  id: number
  fullName: string
  email: string
  role: UserRole
}

export interface AuthResponse {
  accessToken: string
  accessTokenExpiresAt: string
  refreshToken: string
  refreshTokenExpiresAt: string
  user: AuthUser
}

export interface CategoryChild {
  name: string
  slug: string
}

export interface CategoryNode {
  name: string
  slug: string
  /** One level only. */
  children: CategoryChild[]
}

export interface ColorSwatch {
  name: string
  hexCode: string
}

export interface ProductSummary {
  id: number
  name: string
  slug: string
  price: number
  categoryName: string
  isFeatured: boolean
  /** Null when the product has no main image. */
  mainImageUrl: string | null
  colors: ColorSwatch[]
  inStock: boolean
}

export interface PagedResult<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

export interface ProductImage {
  url: string
  isMain: boolean
}

export interface ProductColor {
  id: number
  name: string
  hexCode: string
  images: ProductImage[]
}

export interface ProductSize {
  id: number
  name: string
}

export interface ProductVariant {
  id: number
  colorId: number
  sizeId: number
  sku: string
  inStock: boolean
  /** min(stock, 5): 0–5, 0 when out of stock. */
  maxQuantity: number
}

export interface ProductDetails {
  id: number
  name: string
  slug: string
  description: string
  price: number
  category: { name: string; slug: string; parentName: string }
  colors: ProductColor[]
  sizes: ProductSize[]
  variants: ProductVariant[]
}

export interface FilterOptions {
  colors: ColorSwatch[]
  sizes: { name: string }[]
  /** Null when no active product is in scope. */
  minPrice: number | null
  maxPrice: number | null
}

export type ProductSort = 'newest' | 'priceAsc' | 'priceDesc' | 'nameAsc'

export interface ApiErrorBody {
  code: string
  message: string
  /** Present only for `validationFailed`: field name → messages. */
  errors?: Record<string, string[]>
  details?: unknown
}
