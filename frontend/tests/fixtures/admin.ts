import type {
  AdminImage,
  AdminOrderDetails,
  AdminProductDetails,
  AdminVariant,
  DashboardStats,
  LookupCategory,
  LookupColor,
  LookupSize,
} from '@/lib/api/admin/types'
import type { OrderStatus } from '@/lib/api/types'

// Admin fixtures shaped like the 004 contract, with values from the 001 seed where the tests need
// them (Classic Cotton T-Shirt, Black/M stock 1, SKU MTS-001-BLK-M).

export const COLORS: LookupColor[] = [
  { id: 1, name: 'Black', hex: '#000000' },
  { id: 2, name: 'White', hex: '#FFFFFF' },
  { id: 3, name: 'Navy', hex: '#1F2A44' },
]

export const SIZES: LookupSize[] = ['XS', 'S', 'M', 'L', 'XL'].map((name, i) => ({ id: i + 1, name, displayOrder: i + 1 }))

export const CATEGORY_TREE: LookupCategory[] = [
  {
    id: 1,
    name: 'Men',
    slug: 'men',
    children: [
      { id: 5, name: 'Shirts', slug: 'men-shirts' },
      { id: 4, name: 'T-Shirts', slug: 'men-t-shirts' },
    ],
  },
  { id: 3, name: 'Shoes', slug: 'shoes', children: [{ id: 10, name: 'Sneakers', slug: 'shoes-sneakers' }] },
  { id: 2, name: 'Women', slug: 'women', children: [{ id: 7, name: 'Tops', slug: 'women-tops' }] },
]

/** Allowed next statuses (004 FR-032; constitution Business Rules). */
export const ALLOWED_NEXT: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
}

export function adminVariant(overrides: Partial<AdminVariant> = {}): AdminVariant {
  return {
    id: 11,
    colorId: 1,
    colorName: 'Black',
    sizeId: 3,
    sizeName: 'M',
    sku: 'MTS-001-BLK-M',
    stock: 1,
    version: 'v1',
    ...overrides,
  }
}

export function adminImage(overrides: Partial<AdminImage> = {}): AdminImage {
  return {
    id: 21,
    url: '/images/products/classic-cotton-t-shirt-black.jpg',
    colorId: 1,
    colorName: 'Black',
    displayOrder: 1,
    isMain: true,
    ...overrides,
  }
}

/** By default the seeded Classic Cotton T-Shirt with Black/M (stock 1, low) and Black/L (stock 10). */
export function adminProduct(overrides: Partial<AdminProductDetails> = {}): AdminProductDetails {
  return {
    id: 1,
    name: 'Classic Cotton T-Shirt',
    slug: 'classic-cotton-t-shirt',
    description: 'Soft cotton tee.',
    price: 350,
    category: { id: 4, name: 'T-Shirts', parentName: 'Men' },
    isActive: true,
    isFeatured: true,
    createdAt: '2026-11-01T08:00:00Z',
    variants: [
      adminVariant(),
      adminVariant({ id: 12, sizeId: 4, sizeName: 'L', sku: 'MTS-001-BLK-L', stock: 10, version: 'v1' }),
    ],
    images: [adminImage()],
    ...overrides,
  }
}

/** By default ORD-0008: Pending, Classic Cotton T-Shirt Black/L ×2. */
export function adminOrder(overrides: Partial<AdminOrderDetails> = {}): AdminOrderDetails {
  const status = overrides.status ?? 'Pending'
  return {
    id: 8,
    orderNumber: 'ORD-0008',
    status,
    createdAt: '2026-11-25T09:00:00Z',
    updatedAt: '2026-11-25T09:00:00Z',
    customer: { id: 2, fullName: 'Demo Customer', email: 'customer@store.local', phone: '+201000000000' },
    shippingName: 'Demo Customer',
    shippingPhone: '+201000000002',
    city: 'Cairo',
    addressLine: '12 Tahrir Street, Downtown',
    notes: null,
    items: [
      {
        productVariantId: 12,
        productName: 'Classic Cotton T-Shirt',
        colorName: 'Black',
        sizeName: 'L',
        unitPrice: 350,
        quantity: 2,
        lineTotal: 700,
      },
    ],
    subtotal: 700,
    shippingFee: 50,
    total: 750,
    allowedNextStatuses: ALLOWED_NEXT[status],
    ...overrides,
  }
}

export function dashboardStats(overrides: Partial<DashboardStats> = {}): DashboardStats {
  return {
    from: '2026-10-31T22:00:00Z',
    to: '2026-11-30T22:00:00Z',
    totalRevenue: 5200,
    totalOrders: 8,
    ordersByStatus: { pending: 2, confirmed: 1, shipped: 1, delivered: 3, cancelled: 1 },
    bestSellers: [
      { productId: 1, productName: 'Classic Cotton T-Shirt', unitsSold: 4 },
      { productId: 9, productName: 'Basic Ribbed Top', unitsSold: 3 },
    ],
    lowStockVariants: [
      { variantId: 11, productName: 'Classic Cotton T-Shirt', colorName: 'Black', sizeName: 'M', sku: 'MTS-001-BLK-M', stock: 1 },
    ],
    ...overrides,
  }
}
