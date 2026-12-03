import { type APIRequestContext, test as base, expect, type Page, request } from '@playwright/test'

export const API_ORIGIN = 'http://localhost:5103'

type Role = 'customer' | 'admin'

const ACCOUNTS: Record<Role, { email: string; passwordEnv: string }> = {
  customer: { email: 'customer@store.local', passwordEnv: 'E2E_CUSTOMER_PASSWORD' },
  admin: { email: 'admin@store.local', passwordEnv: 'E2E_ADMIN_PASSWORD' },
}

/**
 * Every test records the browser's requests and fails if any went to the API's origin
 * (spec AC14: the browser talks only to the store; images are served through /_next/image).
 */
export const test = base.extend<{ apiRequestGuard: string[] }>({
  apiRequestGuard: [
    async ({ context }, use) => {
      const apiRequests: string[] = []
      context.on('request', (request) => {
        if (new URL(request.url()).origin === API_ORIGIN) apiRequests.push(request.url())
      })
      await use(apiRequests)
      expect(apiRequests, 'browser requests to the API origin').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

function seededPassword(role: Role): string {
  const { passwordEnv } = ACCOUNTS[role]
  const password = process.env[passwordEnv]
  if (!password) throw new Error(`${passwordEnv} is not set.`)
  return password
}

export interface Credentials {
  email: string
  password: string
}

/** Fills and submits the login form on the current page (keeps any returnUrl in its address). */
export async function submitCredentials(page: Page, { email, password }: Credentials) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
}

/** Fills and submits the login form on the current page with a seeded account. */
export async function submitLogin(page: Page, role: Role) {
  await submitCredentials(page, { email: ACCOUNTS[role].email, password: seededPassword(role) })
}

export async function loginAs(page: Page, role: Role) {
  await page.goto('/login')
  await submitLogin(page, role)
}

export const NEW_CUSTOMER_NAME = 'E2E Shopper'

/**
 * Registers a brand-new customer through the register form (and is then logged in as them), so
 * tests that place or cancel orders never share a customer (specs/006-frontend-shopping FR-038).
 */
export async function registerNewCustomer(page: Page): Promise<Credentials> {
  const credentials = {
    email: `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@store.test`,
    password: 'Passw0rd-e2e',
  }
  await page.goto('/register')
  await page.getByLabel('Full name').fill(NEW_CUSTOMER_NAME)
  await page.getByLabel('Email').fill(credentials.email)
  await page.getByLabel('Phone').fill('+201001234567')
  await page.getByLabel('Password').fill(credentials.password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('navigation', { name: 'Account' }).getByRole('link', { name: NEW_CUSTOMER_NAME })).toBeVisible()
  return credentials
}

/** Chooses a color and size on a product page and adds the quantity to the cart. */
export async function addToCart(page: Page, slug: string, color: string, size: string, quantity = 1) {
  await page.goto(`/products/${slug}`)
  // Radios are visually hidden behind their labels (chips); click the visible label like a user.
  await page.getByRole('group', { name: /^Color/ }).locator('label', { hasText: color }).click()
  await page.getByRole('group', { name: 'Size' }).locator('label', { hasText: new RegExp(`^${size}$`) }).click()
  for (let i = 1; i < quantity; i++) await page.getByRole('button', { name: 'Increase quantity' }).click()
  await page.getByRole('button', { name: 'Add to cart' }).click()
  // A customer's add is a Server Action: wait for it before the test navigates away.
  await expect(page.getByText(/^Added to your cart\./)).toBeVisible()
}

/** The header's cart link; its accessible name carries the count ("Cart, 2 items"). */
export const cartLink = (page: Page) => page.getByRole('banner').getByRole('link', { name: /^Cart/ })

export const GUEST_CART_KEY = 'store_guest_cart_v1'

export interface GuestLine {
  variantId: number
  slug: string
  quantity: number
}

/** The guest cart lines in the page's localStorage ([] when there is none). */
export async function readGuestCart(page: Page): Promise<GuestLine[]> {
  const raw = await page.evaluate((key) => localStorage.getItem(key), GUEST_CART_KEY)
  if (!raw) return []
  return (JSON.parse(raw) as { lines?: GuestLine[] }).lines ?? []
}

interface AdminVariant {
  id: number
  colorName: string
  sizeName: string
  stock: number
  version: string
}

type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled'

export interface DashboardFigures {
  totalRevenue: number
  totalOrders: number
  ordersByStatus: { pending: number; confirmed: number; shipped: number; delivered: number; cancelled: number }
}

/**
 * The admin API, called from Node (not from the browser, so the network guard above is unaffected):
 * used to change data "directly" in the e2e database (specs/006-frontend-shopping research R13).
 */
export class AdminApi {
  private constructor(private readonly api: APIRequestContext) {}

  static async create(): Promise<AdminApi> {
    const login = await request.newContext({ baseURL: API_ORIGIN })
    const response = await login.post('/api/auth/login', {
      data: { email: ACCOUNTS.admin.email, password: seededPassword('admin') },
    })
    expect(response.ok(), 'admin login').toBe(true)
    const { accessToken } = (await response.json()) as { accessToken: string }
    await login.dispose()
    const api = await request.newContext({
      baseURL: API_ORIGIN,
      extraHTTPHeaders: { Authorization: `Bearer ${accessToken}` },
    })
    return new AdminApi(api)
  }

  /** The product id and variant id for a seeded product name, color and size. */
  async findVariant(productName: string, colorName: string, sizeName: string) {
    const list = await this.api.get('/api/admin/products', { params: { search: productName } })
    expect(list.ok(), 'admin product search').toBe(true)
    const { items } = (await list.json()) as { items: { id: number; name: string }[] }
    const product = items.find((item) => item.name === productName)
    if (!product) throw new Error(`Product "${productName}" not found.`)
    const variant = (await this.variants(product.id)).find((v) => v.colorName === colorName && v.sizeName === sizeName)
    if (!variant) throw new Error(`Variant ${productName} ${colorName}/${sizeName} not found.`)
    return { productId: product.id, variantId: variant.id }
  }

  async setVariantStock(productId: number, variantId: number, stock: number) {
    const variant = (await this.variants(productId)).find((v) => v.id === variantId)
    if (!variant) throw new Error(`Variant ${variantId} not found in product ${productId}.`)
    const response = await this.api.put(`/api/admin/variants/${variantId}`, { data: { stock, version: variant.version } })
    expect(response.ok(), 'admin stock update').toBe(true)
  }

  async variantStock(productId: number, variantId: number): Promise<number> {
    const variant = (await this.variants(productId)).find((v) => v.id === variantId)
    if (!variant) throw new Error(`Variant ${variantId} not found in product ${productId}.`)
    return variant.stock
  }

  /** The API's dashboard for a UTC range (`from` inclusive, `to` exclusive). */
  async dashboard(fromUtc: string, toUtc: string): Promise<DashboardFigures> {
    const response = await this.api.get('/api/admin/dashboard', { params: { from: fromUtc, to: toUtc } })
    expect(response.ok(), 'admin dashboard').toBe(true)
    return (await response.json()) as DashboardFigures
  }

  async setProductActive(productId: number, active: boolean) {
    const response = await this.api.patch(`/api/admin/products/${productId}/status`, { data: { active } })
    expect(response.ok(), `admin product ${productId} status`).toBe(true)
  }

  /** Deletes a category; one that is already gone counts as deleted. */
  async deleteCategory(categoryId: number) {
    const response = await this.api.delete(`/api/admin/categories/${categoryId}`)
    expect(response.ok() || response.status() === 404, `admin delete category ${categoryId}`).toBe(true)
  }

  async changeOrderStatus(orderId: number, status: OrderStatus) {
    const response = await this.api.patch(`/api/admin/orders/${orderId}/status`, { data: { status } })
    expect(response.ok(), `admin order ${orderId} → ${status}`).toBe(true)
  }

  async dispose() {
    await this.api.dispose()
  }

  private async variants(productId: number): Promise<AdminVariant[]> {
    const response = await this.api.get(`/api/admin/products/${productId}`)
    expect(response.ok(), 'admin product details').toBe(true)
    return ((await response.json()) as { variants: AdminVariant[] }).variants
  }
}

/** A logged-in admin API client; call `dispose()` when done. */
export function adminApi(): Promise<AdminApi> {
  return AdminApi.create()
}

// --- Admin specs (specs/007-frontend-admin research R14) ---

/** A name no other test or run uses, e.g. "E2E Tee 1764750000000-k3j9a". */
export function uniqueName(area: string): string {
  return `E2E ${area} ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

interface TestFile {
  name: string
  mimeType: string
  buffer: Buffer
}

const ONE_PIXEL_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

/** A valid 1×1 PNG, built in memory (nothing large is committed). */
export function pngFile(name = 'e2e.png'): TestFile {
  return { name, mimeType: 'image/png', buffer: Buffer.from(ONE_PIXEL_PNG, 'base64') }
}

/** Text with an image name and type: only the API's content check can catch it. */
export function fakeJpgFile(): TestFile {
  return { name: 'not-an-image.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('This is plain text, not an image.') }
}

/** One byte over the 5 MiB upload limit. */
export function oversizeImageFile(): TestFile {
  return { name: 'too-large.png', mimeType: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) }
}

/**
 * Places an order as a newly registered customer, entirely from Node through the API (setup that is
 * not under test, so it never touches the browser or the network guard).
 */
export async function placeOrderAsNewCustomer(
  lines: readonly { variantId: number; quantity: number }[],
): Promise<{ orderId: number; orderNumber: string }> {
  const api = await request.newContext({ baseURL: API_ORIGIN })
  try {
    const registered = await api.post('/api/auth/register', {
      data: {
        fullName: NEW_CUSTOMER_NAME,
        email: `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@store.test`,
        phone: '+201001234567',
        password: 'Passw0rd-e2e',
      },
    })
    expect(registered.ok(), 'register a customer').toBe(true)
    const { accessToken } = (await registered.json()) as { accessToken: string }
    const headers = { Authorization: `Bearer ${accessToken}` }
    for (const line of lines) {
      const added = await api.post('/api/cart/items', { headers, data: line })
      expect(added.ok(), `add variant ${line.variantId} to the cart`).toBe(true)
    }
    const placed = await api.post('/api/orders', {
      headers,
      data: { shippingName: NEW_CUSTOMER_NAME, shippingPhone: '+201001234567', city: 'Cairo', addressLine: '12 Tahrir Street' },
    })
    expect(placed.ok(), 'place the order').toBe(true)
    const order = (await placed.json()) as { id: number; orderNumber: string }
    return { orderId: order.id, orderNumber: order.orderNumber }
  } finally {
    await api.dispose()
  }
}

/**
 * Undoes what an admin spec did to the public catalog, so 005's browse.spec (exactly 18 products
 * and the seeded category menu) is never affected. Rules: test products go only into seeded child
 * categories and end inactive; test categories never get products (products can't be deleted, so
 * such a category could never be removed).
 */
export class CatalogCleanup {
  private readonly products = new Set<number>()
  private readonly categories: number[] = []

  /** A product the test activated: it is deactivated afterwards. */
  trackActivated(productId: number) {
    this.products.add(productId)
  }

  /** A category the test created: it is deleted afterwards (children before their parents). */
  trackCategory(categoryId: number) {
    if (!this.categories.includes(categoryId)) this.categories.push(categoryId)
  }

  async run() {
    if (this.products.size === 0 && this.categories.length === 0) return
    const admin = await adminApi()
    try {
      for (const productId of this.products) await admin.setProductActive(productId, false)
      for (const categoryId of [...this.categories].reverse()) await admin.deleteCategory(categoryId)
    } finally {
      await admin.dispose()
    }
  }
}

/**
 * `test` for the admin specs: an automatic `catalogCleanup` runs after every test, even a failed
 * one. It requires one worker (playwright.config.ts), so no admin spec ever runs while another spec
 * counts the catalog; a CLI `--workers` override fails at once instead of breaking other specs.
 */
export const adminTest = test.extend<{ catalogCleanup: CatalogCleanup }>({
  catalogCleanup: [
    // Playwright requires an object pattern as the first parameter, even when no fixture is used.
    async ({}, use, testInfo) => {
      expect(testInfo.config.workers, 'admin specs must run with one worker').toBe(1)
      const cleanup = new CatalogCleanup()
      await use(cleanup)
      await cleanup.run()
    },
    { auto: true },
  ],
})
