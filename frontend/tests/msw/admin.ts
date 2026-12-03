import { http, HttpResponse } from 'msw'
import type {
  AdminCategory,
  AdminImage,
  AdminOrderDetails,
  AdminProductDetails,
  AdminProductListItem,
  DashboardStats,
} from '@/lib/api/admin/types'
import type { OrderStatus } from '@/lib/api/types'
import { ALLOWED_NEXT, adminOrder, adminProduct, CATEGORY_TREE, COLORS, dashboardStats, SIZES } from '../fixtures/admin'
import { api, apiError, count, hasBearer, unauthorized } from './common'

// A small fake of the 004 admin API with per-test state (reset after each test in tests/setup.ts).
// It applies the API's rules closely enough for the frontend's tests; tests that need a specific
// error override a route with `server.use(...)`.

const LOW_STOCK_THRESHOLD = 3
const PAGE_SIZE = 20

interface AdminState {
  products: AdminProductDetails[]
  categories: AdminCategory[]
  orders: AdminOrderDetails[]
  orderedVariantIds: Set<number>
  dashboard: DashboardStats
  nextId: number
}

function flatCategories(): AdminCategory[] {
  return CATEGORY_TREE.flatMap((top) => [
    { id: top.id, name: top.name, slug: top.slug, parentId: null },
    ...top.children.map((child) => ({ ...child, parentId: top.id })),
  ])
}

function initialState(): AdminState {
  return {
    products: [adminProduct()],
    categories: flatCategories(),
    orders: [adminOrder()],
    orderedVariantIds: new Set([12]),
    dashboard: dashboardStats(),
    nextId: 1000,
  }
}

let state = initialState()

export function resetAdminState() {
  state = initialState()
}

export function setAdminProducts(products: AdminProductDetails[]) {
  state.products = structuredClone(products)
}

export function adminProducts(): AdminProductDetails[] {
  return state.products
}

export function setAdminOrders(orders: AdminOrderDetails[]) {
  state.orders = structuredClone(orders)
}

export function adminOrders(): AdminOrderDetails[] {
  return state.orders
}

export function adminCategories(): AdminCategory[] {
  return state.categories
}

export function setAdminDashboard(dashboard: DashboardStats) {
  state.dashboard = dashboard
}

/** Variants that appear in an order cannot be deleted (409 `variantInUse`). */
export function markVariantOrdered(variantId: number) {
  state.orderedVariantIds.add(variantId)
}

function nextId() {
  state.nextId += 1
  return state.nextId
}

function slugOf(name: string) {
  return name
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

const validation = (field: string, message: string) =>
  apiError(400, 'validationFailed', 'Validation failed.', { [field]: [message] })

// --- Lookups ---

function lookups() {
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)
  const tops = state.categories.filter((c) => c.parentId === null).sort(byName)
  return {
    colors: COLORS,
    sizes: SIZES,
    categories: tops.map((top) => ({
      id: top.id,
      name: top.name,
      slug: top.slug,
      children: state.categories
        .filter((c) => c.parentId === top.id)
        .sort(byName)
        .map(({ id, name, slug }) => ({ id, name, slug })),
    })),
  }
}

// --- Products ---

const isLow = (stock: number) => stock >= 1 && stock <= LOW_STOCK_THRESHOLD

function toListItem(product: AdminProductDetails): AdminProductListItem {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    category: { id: product.category.id, name: product.category.name },
    price: product.price,
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    variantCount: product.variants.length,
    totalStock: product.variants.reduce((sum, v) => sum + v.stock, 0),
    mainImageUrl: product.images.find((i) => i.isMain)?.url ?? null,
    hasLowStock: product.variants.some((v) => isLow(v.stock)),
  }
}

function matchesFlag(value: boolean, param: string | null) {
  return param === null || String(value) === param
}

function matchesSearch(product: AdminProductDetails, search: string | null) {
  if (!search) return true
  const term = search.toLowerCase()
  return (
    product.name.toLowerCase().includes(term) ||
    product.slug.includes(term) ||
    product.variants.some((v) => v.sku.toLowerCase().includes(term))
  )
}

const SORTS: Record<string, (a: AdminProductDetails, b: AdminProductDetails) => number> = {
  newest: (a, b) => b.id - a.id,
  nameAsc: (a, b) => a.name.localeCompare(b.name),
  nameDesc: (a, b) => b.name.localeCompare(a.name),
  priceAsc: (a, b) => a.price - b.price,
  priceDesc: (a, b) => b.price - a.price,
}

function paged<T>(items: T[], url: URL) {
  const page = Number(url.searchParams.get('page') ?? 1)
  const pageSize = Number(url.searchParams.get('pageSize') ?? PAGE_SIZE)
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    totalCount: items.length,
    totalPages: Math.ceil(items.length / pageSize),
  }
}

function listProducts(url: URL) {
  const p = url.searchParams
  const categoryId = p.get('categoryId')
  const sort = SORTS[p.get('sort') ?? 'newest']
  if (!sort) return validation('sort', 'Unknown sort.')
  const items = state.products
    .filter(
      (product) =>
        matchesSearch(product, p.get('search')) &&
        (!categoryId || product.category.id === Number(categoryId)) &&
        matchesFlag(product.isActive, p.get('active')) &&
        matchesFlag(product.isFeatured, p.get('featured')) &&
        matchesFlag(product.variants.some((v) => isLow(v.stock)), p.get('lowStock')),
    )
    .sort(sort)
    .map(toListItem)
  return HttpResponse.json(paged(items, url))
}

function findProduct(id: unknown) {
  return state.products.find((p) => p.id === Number(id))
}

const productNotFound = () => apiError(404, 'productNotFound', 'Product not found.')

interface SaveBody {
  name: string
  slug: string | null
  description: string
  price: number
  categoryId: number
  isFeatured: boolean
}

/** The category and slug for a save, or an error response. */
function checkSave(body: SaveBody, currentSlug: string | null, productId: number | null) {
  const category = state.categories.find((c) => c.id === body.categoryId)
  if (!category || category.parentId === null) return { error: validation('categoryId', 'Choose a child category.') }
  const slug = body.slug ?? currentSlug ?? slugOf(body.name)
  if (slug === 'filters') return { error: validation('slug', "The slug 'filters' is reserved.") }
  if (state.products.some((p) => p.slug === slug && p.id !== productId)) {
    return { error: apiError(409, 'slugAlreadyExists', 'Slug already exists.') }
  }
  const parent = state.categories.find((c) => c.id === category.parentId)!
  return { slug, category: { id: category.id, name: category.name, parentName: parent.name } }
}

async function createProduct(request: Request) {
  const body = (await request.json()) as SaveBody
  const checked = checkSave(body, null, null)
  if (checked.error) return checked.error
  const product: AdminProductDetails = {
    id: nextId(),
    name: body.name,
    slug: checked.slug!,
    description: body.description,
    price: body.price,
    category: checked.category!,
    isActive: false,
    isFeatured: body.isFeatured,
    createdAt: '2026-12-03T10:00:00Z',
    variants: [],
    images: [],
  }
  state.products.push(product)
  return HttpResponse.json(product, { status: 201 })
}

async function updateProduct(request: Request, id: unknown) {
  const product = findProduct(id)
  if (!product) return productNotFound()
  const body = (await request.json()) as SaveBody
  const checked = checkSave(body, body.slug === null ? product.slug : null, product.id)
  if (checked.error) return checked.error
  Object.assign(product, {
    name: body.name,
    slug: checked.slug,
    description: body.description,
    price: body.price,
    category: checked.category,
    isFeatured: body.isFeatured,
  })
  return HttpResponse.json(product)
}

async function setStatus(request: Request, id: unknown) {
  const product = findProduct(id)
  if (!product) return productNotFound()
  const { active } = (await request.json()) as { active: boolean }
  const hasVariants = product.variants.length > 0
  const hasImages = product.images.length > 0
  if (active && (!hasVariants || !hasImages)) {
    return apiError(409, 'productNotReady', 'The product is not ready.', undefined, { hasVariants, hasImages })
  }
  product.isActive = active
  return HttpResponse.json(product)
}

// --- Variants ---

function findVariant(id: unknown) {
  for (const product of state.products) {
    const variant = product.variants.find((v) => v.id === Number(id))
    if (variant) return { product, variant }
  }
  return undefined
}

const variantNotFound = () => apiError(404, 'variantNotFound', 'Variant not found.')

async function addVariant(request: Request, productId: unknown) {
  const product = findProduct(productId)
  if (!product) return productNotFound()
  const body = (await request.json()) as { colorId: number; sizeId: number; stock: number }
  const color = COLORS.find((c) => c.id === body.colorId)
  const size = SIZES.find((s) => s.id === body.sizeId)
  if (!color) return validation('colorId', 'Unknown color.')
  if (!size) return validation('sizeId', 'Unknown size.')
  if (body.stock < 0 || body.stock > 10_000) return validation('stock', 'Stock must be between 0 and 10000.')
  if (product.variants.some((v) => v.colorId === color.id && v.sizeId === size.id)) {
    return apiError(409, 'variantAlreadyExists', 'Variant already exists.')
  }
  const variant = {
    id: nextId(),
    colorId: color.id,
    colorName: color.name,
    sizeId: size.id,
    sizeName: size.name,
    sku: `${product.slug}-${color.name}-${size.name}`.toUpperCase(),
    stock: body.stock,
    version: 'v1',
  }
  product.variants.push(variant)
  return HttpResponse.json(variant, { status: 201 })
}

async function updateStock(request: Request, id: unknown) {
  const found = findVariant(id)
  if (!found) return variantNotFound()
  const { stock, version } = (await request.json()) as { stock: number; version: string }
  const { variant } = found
  if (version !== variant.version) {
    return apiError(409, 'stockChanged', 'The stock changed.', undefined, {
      variantId: variant.id,
      stock: variant.stock,
      version: variant.version,
    })
  }
  variant.stock = stock
  variant.version = `v${Number(variant.version.slice(1)) + 1}`
  return HttpResponse.json(variant)
}

/** Simulates a sale between the admin's load and save: stock down, new version. */
export function sellFromVariant(variantId: number, quantity = 1) {
  const found = findVariant(variantId)
  if (!found) throw new Error(`No variant ${variantId}`)
  found.variant.stock -= quantity
  found.variant.version = `v${Number(found.variant.version.slice(1)) + 1}`
}

function deleteVariant(id: unknown) {
  const found = findVariant(id)
  if (!found) return variantNotFound()
  if (state.orderedVariantIds.has(found.variant.id)) return apiError(409, 'variantInUse', 'Variant is in use.')
  const { product } = found
  product.variants = product.variants.filter((v) => v.id !== found.variant.id)
  if (product.variants.length === 0) product.isActive = false
  return new HttpResponse(null, { status: 204 })
}

// --- Images ---

function findImage(id: unknown) {
  for (const product of state.products) {
    const image = product.images.find((i) => i.id === Number(id))
    if (image) return { product, image }
  }
  return undefined
}

const imageNotFound = () => apiError(404, 'imageNotFound', 'Image not found.')

function groupOf(product: AdminProductDetails, colorId: number | null) {
  return product.images.filter((i) => i.colorId === colorId)
}

function makeMain(product: AdminProductDetails, image: AdminImage) {
  for (const other of groupOf(product, image.colorId)) other.isMain = other.id === image.id
}

async function uploadImage(request: Request, productId: unknown) {
  const product = findProduct(productId)
  if (!product) return productNotFound()
  const form = await request.formData()
  const file = form.get('file')
  if (!(file instanceof File) || !file.type.startsWith('image/')) {
    return apiError(400, 'invalidImage', 'The file is not a supported image.')
  }
  const colorValue = form.get('colorId')
  const colorId = colorValue ? Number(colorValue) : null
  if (colorId !== null && !product.variants.some((v) => v.colorId === colorId)) {
    return validation('colorId', 'The product has no variant in this color.')
  }
  const group = groupOf(product, colorId)
  const image: AdminImage = {
    id: nextId(),
    url: `/images/uploads/${nextId()}.png`,
    colorId,
    colorName: COLORS.find((c) => c.id === colorId)?.name ?? null,
    displayOrder: group.length + 1,
    isMain: false,
  }
  product.images.push(image)
  if (form.get('isMain') === 'true' || group.length === 0) makeMain(product, image)
  return HttpResponse.json(image, { status: 201 })
}

async function updateImage(request: Request, id: unknown) {
  const found = findImage(id)
  if (!found) return imageNotFound()
  const body = (await request.json()) as { isMain?: boolean; displayOrder?: number }
  if (body.isMain === false) return validation('isMain', 'Choose another main image instead.')
  if (body.displayOrder !== undefined && (body.displayOrder < 1 || body.displayOrder > 1000)) {
    return validation('displayOrder', 'Display order must be between 1 and 1000.')
  }
  if (body.displayOrder !== undefined) found.image.displayOrder = body.displayOrder
  if (body.isMain) makeMain(found.product, found.image)
  return HttpResponse.json(found.image)
}

function deleteImage(id: unknown) {
  const found = findImage(id)
  if (!found) return imageNotFound()
  const { product, image } = found
  product.images = product.images.filter((i) => i.id !== image.id)
  const rest = groupOf(product, image.colorId).sort((a, b) => a.displayOrder - b.displayOrder)
  if (image.isMain && rest.length > 0) makeMain(product, rest[0])
  if (product.images.length === 0) product.isActive = false
  return new HttpResponse(null, { status: 204 })
}

// --- Categories ---

const categoryNotFound = () => apiError(404, 'categoryNotFound', 'Category not found.')

async function createCategory(request: Request) {
  const { name, parentId } = (await request.json()) as { name: string; parentId: number | null }
  if (!name || name.trim().length < 2) return validation('name', 'Name must be at least 2 characters.')
  const parent = parentId === null ? null : state.categories.find((c) => c.id === parentId)
  if (parentId !== null && (!parent || parent.parentId !== null)) return validation('parentId', 'Choose a top-level category.')
  const slug = parent ? `${parent.slug}-${slugOf(name)}` : slugOf(name)
  if (state.categories.some((c) => c.slug === slug)) return apiError(409, 'slugAlreadyExists', 'Slug already exists.')
  const category = { id: nextId(), name: name.trim(), slug, parentId }
  state.categories.push(category)
  return HttpResponse.json(category, { status: 201 })
}

async function renameCategory(request: Request, id: unknown) {
  const category = state.categories.find((c) => c.id === Number(id))
  if (!category) return categoryNotFound()
  const { name } = (await request.json()) as { name: string }
  if (!name || name.trim().length < 2) return validation('name', 'Name must be at least 2 characters.')
  category.name = name.trim()
  return HttpResponse.json(category)
}

function deleteCategory(id: unknown) {
  const category = state.categories.find((c) => c.id === Number(id))
  if (!category) return categoryNotFound()
  const hasChildren = state.categories.some((c) => c.parentId === category.id)
  const hasProducts = state.products.some((p) => p.category.id === category.id)
  if (hasChildren || hasProducts) return apiError(409, 'categoryInUse', 'Category is in use.')
  state.categories = state.categories.filter((c) => c.id !== category.id)
  return new HttpResponse(null, { status: 204 })
}

// --- Orders ---

function listOrders(url: URL) {
  const p = url.searchParams
  const search = p.get('search')?.toLowerCase()
  const from = p.get('from')
  const to = p.get('to')
  const items = state.orders
    .filter(
      (o) =>
        (!p.get('status') || o.status === p.get('status')) &&
        (!search || o.orderNumber.toLowerCase().includes(search) || o.customer.email.toLowerCase().includes(search)) &&
        (!from || o.createdAt >= from) &&
        (!to || o.createdAt < to),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      customerName: o.customer.fullName,
      customerEmail: o.customer.email,
      itemCount: o.items.length,
      total: o.total,
      createdAt: o.createdAt,
    }))
  return HttpResponse.json(paged(items, url))
}

const orderNotFound = () => apiError(404, 'orderNotFound', 'Order not found.')

async function changeStatus(request: Request, id: unknown) {
  const order = state.orders.find((o) => o.id === Number(id))
  if (!order) return orderNotFound()
  const { status } = (await request.json()) as { status: OrderStatus }
  if (!ALLOWED_NEXT[order.status].includes(status)) {
    return apiError(409, 'invalidStatusTransition', 'Invalid status transition.', undefined, {
      status: order.status,
      allowedNextStatuses: ALLOWED_NEXT[order.status],
    })
  }
  Object.assign(order, { status, allowedNextStatuses: ALLOWED_NEXT[status], updatedAt: '2026-12-03T12:00:00Z' })
  return HttpResponse.json(order)
}

// --- Handlers ---

/** Every admin route checks for a Bearer token first, like the API. */
function guarded<Args extends unknown[]>(route: string, handle: (...args: Args) => Response | Promise<Response>) {
  return (request: Request, ...args: Args) => {
    count(route)
    return hasBearer(request) ? handle(...args) : unauthorized()
  }
}

export const adminHandlers = [
  http.get(api('/api/admin/lookups'), ({ request }) =>
    guarded('GET /api/admin/lookups', () => HttpResponse.json(lookups()))(request),
  ),
  http.get(api('/api/admin/dashboard'), ({ request }) =>
    guarded('GET /api/admin/dashboard', () => {
      const url = new URL(request.url)
      return HttpResponse.json({
        ...state.dashboard,
        from: url.searchParams.get('from') ?? state.dashboard.from,
        to: url.searchParams.get('to') ?? state.dashboard.to,
      })
    })(request),
  ),
  http.get(api('/api/admin/products'), ({ request }) =>
    guarded('GET /api/admin/products', () => listProducts(new URL(request.url)))(request),
  ),
  http.post(api('/api/admin/products'), ({ request }) => guarded('POST /api/admin/products', () => createProduct(request))(request)),
  http.get(api('/api/admin/products/:id'), ({ request, params }) =>
    guarded('GET /api/admin/products/:id', () => {
      const product = findProduct(params.id)
      return product ? HttpResponse.json(product) : productNotFound()
    })(request),
  ),
  http.put(api('/api/admin/products/:id'), ({ request, params }) =>
    guarded('PUT /api/admin/products/:id', () => updateProduct(request, params.id))(request),
  ),
  http.patch(api('/api/admin/products/:id/status'), ({ request, params }) =>
    guarded('PATCH /api/admin/products/:id/status', () => setStatus(request, params.id))(request),
  ),
  http.post(api('/api/admin/products/:id/variants'), ({ request, params }) =>
    guarded('POST /api/admin/products/:id/variants', () => addVariant(request, params.id))(request),
  ),
  http.put(api('/api/admin/variants/:id'), ({ request, params }) =>
    guarded('PUT /api/admin/variants/:id', () => updateStock(request, params.id))(request),
  ),
  http.delete(api('/api/admin/variants/:id'), ({ request, params }) =>
    guarded('DELETE /api/admin/variants/:id', () => deleteVariant(params.id))(request),
  ),
  http.post(api('/api/admin/products/:id/images'), ({ request, params }) =>
    guarded('POST /api/admin/products/:id/images', () => uploadImage(request, params.id))(request),
  ),
  http.patch(api('/api/admin/images/:id'), ({ request, params }) =>
    guarded('PATCH /api/admin/images/:id', () => updateImage(request, params.id))(request),
  ),
  http.delete(api('/api/admin/images/:id'), ({ request, params }) =>
    guarded('DELETE /api/admin/images/:id', () => deleteImage(params.id))(request),
  ),
  http.post(api('/api/admin/categories'), ({ request }) =>
    guarded('POST /api/admin/categories', () => createCategory(request))(request),
  ),
  http.put(api('/api/admin/categories/:id'), ({ request, params }) =>
    guarded('PUT /api/admin/categories/:id', () => renameCategory(request, params.id))(request),
  ),
  http.delete(api('/api/admin/categories/:id'), ({ request, params }) =>
    guarded('DELETE /api/admin/categories/:id', () => deleteCategory(params.id))(request),
  ),
  http.get(api('/api/admin/orders'), ({ request }) =>
    guarded('GET /api/admin/orders', () => listOrders(new URL(request.url)))(request),
  ),
  http.get(api('/api/admin/orders/:id'), ({ request, params }) =>
    guarded('GET /api/admin/orders/:id', () => {
      const order = state.orders.find((o) => o.id === Number(params.id))
      return order ? HttpResponse.json(order) : orderNotFound()
    })(request),
  ),
  http.patch(api('/api/admin/orders/:id/status'), ({ request, params }) =>
    guarded('PATCH /api/admin/orders/:id/status', () => changeStatus(request, params.id))(request),
  ),
]
