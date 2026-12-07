import type { OrderItem, OrderStatus } from '../types'

// Admin API types, written by hand from specs/004-backend-admin/contracts/api.md
// (specs/007-frontend-admin/data-model.md "API types (004)"). Dates are ISO 8601 UTC strings.

export interface LookupColor {
  id: number
  name: string
  hex: string
}

export interface LookupSize {
  id: number
  name: string
  displayOrder: number
}

export interface LookupCategory {
  id: number
  name: string
  slug: string
  children: { id: number; name: string; slug: string }[]
}

/** Colors by name, sizes by display order, categories and children by name. */
export interface Lookups {
  colors: LookupColor[]
  sizes: LookupSize[]
  categories: LookupCategory[]
}

export type AdminProductSort = 'newest' | 'nameAsc' | 'nameDesc' | 'priceAsc' | 'priceDesc'

export interface AdminProductListItem {
  id: number
  name: string
  slug: string
  category: { id: number; name: string }
  price: number
  isActive: boolean
  isFeatured: boolean
  variantCount: number
  totalStock: number
  /** Null when the product has no image. */
  mainImageUrl: string | null
  hasLowStock: boolean
}

export interface AdminVariant {
  id: number
  colorId: number
  colorName: string
  sizeId: number
  sizeName: string
  sku: string
  stock: number
  /** Concurrency token (base64): sent back with a stock change. */
  version: string
}

export interface AdminImage {
  id: number
  url: string
  /** Null for an image that belongs to no color. */
  colorId: number | null
  colorName: string | null
  displayOrder: number
  isMain: boolean
}

export interface AdminProductDetails {
  id: number
  name: string
  slug: string
  description: string
  price: number
  category: { id: number; name: string; parentName: string }
  isActive: boolean
  isFeatured: boolean
  createdAt: string
  variants: AdminVariant[]
  images: AdminImage[]
}

/** Body of `POST /api/admin/products` and `PUT /api/admin/products/{id}`. */
export interface SaveProductInput {
  name: string
  /** Null: generated on create, kept on update. */
  slug: string | null
  description: string
  price: number
  categoryId: number
  isFeatured: boolean
}

export interface AdminCategory {
  id: number
  name: string
  slug: string
  /** Null for a top-level category. */
  parentId: number | null
}

export interface AdminOrderSummary {
  id: number
  orderNumber: string
  status: OrderStatus
  customerName: string
  customerEmail: string
  itemCount: number
  total: number
  createdAt: string
}

export interface AdminOrderDetails {
  id: number
  orderNumber: string
  status: OrderStatus
  createdAt: string
  updatedAt: string
  customer: { id: number; fullName: string; email: string; phone: string }
  shippingName: string
  shippingPhone: string
  city: string
  addressLine: string
  notes: string | null
  items: OrderItem[]
  subtotal: number
  shippingFee: number
  total: number
  /** The statuses the admin may move the order to now; empty for Delivered and Cancelled. */
  allowedNextStatuses: OrderStatus[]
}

export interface DashboardStats {
  from: string
  to: string
  totalRevenue: number
  totalOrders: number
  /** All five statuses, zeros included. */
  ordersByStatus: { pending: number; confirmed: number; shipped: number; delivered: number; cancelled: number }
  bestSellers: { productId: number; productName: string; unitsSold: number }[]
  /** No product id: a low-stock row links to the product list searched by its SKU. */
  lowStockVariants: { variantId: number; productName: string; colorName: string; sizeName: string; sku: string; stock: number }[]
}

/** `details` of 409 `productNotReady`. */
export interface ProductNotReadyDetails {
  hasVariants: boolean
  hasImages: boolean
}

/** `details` of 409 `stockChanged`: the current values. */
export interface StockChangedDetails {
  variantId: number
  stock: number
  version: string
}

/** `details` of 409 `invalidStatusTransition`. */
export interface InvalidStatusTransitionDetails {
  status: OrderStatus
  allowedNextStatuses: OrderStatus[]
}
