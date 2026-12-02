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

// Shopping (specs/003-backend-shopping/contracts/api.md; specs/006-frontend-shopping/data-model.md
// "API types added (003)").

export type CartLineStatus = 'available' | 'quantityReduced' | 'outOfStock' | 'unavailable'

export interface CartItem {
  itemId: number
  variantId: number
  productName: string
  slug: string
  colorName: string
  sizeName: string
  unitPrice: number
  lineTotal: number
  /** The product's main image for this color, or null when it has none. */
  imageUrl: string | null
  quantity: number
  /** min(stock, 5). */
  maxQuantity: number
  status: CartLineStatus
}

export interface Cart {
  items: CartItem[]
  /** Number of lines (the header shows units instead). */
  itemCount: number
  /** `available` lines only. */
  subtotal: number
  /** 0 when the subtotal is 0. */
  shippingFee: number
  total: number
  canCheckout: boolean
}

export type MergeReason = 'variantNotFound' | 'outOfStock' | 'cartFull' | 'quantityReduced'

export interface MergeAdjustment {
  variantId: number
  reason: MergeReason
  requestedQuantity: number
  /** 0 when skipped; the quantity actually set when reduced. */
  quantity: number
}

export interface MergeResult {
  cart: Cart
  adjustments: MergeAdjustment[]
}

export type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled'

export interface OrderSummary {
  id: number
  orderNumber: string
  status: OrderStatus
  /** Number of order lines. */
  itemCount: number
  total: number
  createdAt: string
}

export interface OrderItem {
  productVariantId: number
  productName: string
  colorName: string
  sizeName: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export interface OrderDetails {
  id: number
  orderNumber: string
  status: OrderStatus
  createdAt: string
  updatedAt: string
  shippingName: string
  shippingPhone: string
  city: string
  addressLine: string
  notes: string | null
  items: OrderItem[]
  subtotal: number
  shippingFee: number
  total: number
  canCancel: boolean
}

export interface PlaceOrderInput {
  shippingName: string
  shippingPhone: string
  city: string
  addressLine: string
  notes?: string
}

/** `details` of 409 `insufficientStock`. */
export interface InsufficientStockDetails {
  variantId: number
  maxQuantity: number
}

/** `details` of 409 `cartChanged`. */
export interface CartChangedDetails {
  items: { itemId: number; variantId: number; status: CartLineStatus; maxQuantity: number }[]
}

export interface ApiErrorBody {
  code: string
  message: string
  /** Present only for `validationFailed`: field name → messages. */
  errors?: Record<string, string[]>
  details?: unknown
}
