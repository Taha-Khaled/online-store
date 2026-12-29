import { crc32, deflateSync } from 'node:zlib'
import { type APIRequestContext, type BrowserContext, test as base, expect, type Page, request } from '@playwright/test'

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

export interface AdminImageInfo {
  id: number
  url: string
  colorName: string | null
  displayOrder: number
  isMain: boolean
}

export interface AdminProductInfo {
  slug: string
  isActive: boolean
  images: AdminImageInfo[]
}

interface LookupCategoryInfo {
  id: number
  name: string
  slug: string
  children: LookupCategoryInfo[]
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

  /** A product's slug, status and images, read straight from the API. */
  async product(productId: number): Promise<AdminProductInfo> {
    const response = await this.api.get(`/api/admin/products/${productId}`)
    expect(response.ok(), 'admin product details').toBe(true)
    return (await response.json()) as AdminProductInfo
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

  /** A category's id and name by its slug, from the admin lookups; undefined when there is none. */
  async categoryBySlug(slug: string): Promise<{ id: number; name: string } | undefined> {
    const response = await this.api.get('/api/admin/lookups')
    expect(response.ok(), 'admin lookups').toBe(true)
    const { categories } = (await response.json()) as { categories: LookupCategoryInfo[] }
    return categories.flatMap((top) => [top, ...top.children]).find((category) => category.slug === slug)
  }

  /** Deletes a category; one that is already gone counts as deleted. */
  async deleteCategory(categoryId: number) {
    const response = await this.api.delete(`/api/admin/categories/${categoryId}`)
    expect(response.ok() || response.status() === 404, `admin delete category ${categoryId}`).toBe(true)
  }

  /** An order's status, UTC creation time and total, read straight from the API. */
  async order(orderId: number): Promise<{ status: OrderStatus; createdAt: string; total: number }> {
    const response = await this.api.get(`/api/admin/orders/${orderId}`)
    expect(response.ok(), `admin order ${orderId}`).toBe(true)
    return (await response.json()) as { status: OrderStatus; createdAt: string; total: number }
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

/** Logs in as the seeded admin, then opens `path`. */
export async function openAsAdmin(page: Page, path: string) {
  await loginAs(page, 'admin')
  await expect(page).toHaveURL('/admin')
  await page.goto(path)
}

/** Fills the product form with a test product in the seeded Men → T-Shirts. */
export async function fillProduct(page: Page, name: string, slug = '') {
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByLabel('Slug (optional)').fill(slug)
  await page.getByLabel('Description').fill('Made by an end-to-end test.')
  await page.getByLabel('Price (EGP)').fill('199.99')
  await page.getByLabel('Category').selectOption({ label: 'T-Shirts' })
}

/** Creates an inactive test product through the form; returns its id from the edit page's address. */
export async function createProduct(page: Page, name: string): Promise<number> {
  await page.goto('/admin/products/new')
  await fillProduct(page, name)
  await page.getByRole('button', { name: 'Create product' }).click()
  await expect(page).toHaveURL(/\/admin\/products\/\d+$/)
  return Number(new URL(page.url()).pathname.split('/').at(-1))
}

/** A name no other test or run uses, e.g. "E2E Tee 1764750000000-k3j9a". */
export function uniqueName(area: string): string {
  return `E2E ${area} ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

interface TestFile {
  name: string
  mimeType: string
  buffer: Buffer
}

const PNG_SIDE = 32

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

/**
 * A valid 32×32 RGB PNG with a colour gradient, built in memory (nothing is committed). A 1×1
 * grayscale pixel is valid too, but the store's image optimizer turns it into a WebP the browser
 * can't draw, so a test image looks like a small real one.
 */
export function pngFile(name = 'e2e.png'): TestFile {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(PNG_SIDE, 0)
  header.writeUInt32BE(PNG_SIDE, 4)
  header.set([8, 2, 0, 0, 0], 8) // 8-bit RGB, no interlace
  const rows: number[] = []
  for (let y = 0; y < PNG_SIDE; y++) {
    rows.push(0) // filter: none
    for (let x = 0; x < PNG_SIDE; x++) rows.push(x * 8, y * 8, 128)
  }
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(Buffer.from(rows))),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
  return { name, mimeType: 'image/png', buffer: png }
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

// --- Arabic (specs/008-theme-and-languages SC-001) ---

const BRAND = 'Store'

export async function expectArabic(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
}

/** A data value as the store writes it inside a plain-text message: between isolate marks (`isolate` in src/i18n/format). */
export const isolated = (value: string) => `\u2068${value}\u2069`

/** Sets the `locale` cookie, as the language switch does. */
export async function useArabic(context: BrowserContext, baseURL: string | undefined) {
  await context.addCookies([{ name: 'locale', value: 'ar', url: baseURL }])
}

/**
 * Latin words left in the header, main and footer once data is removed: data values sit in `<bdi>`
 * (FR-012) or, in plain-text messages, between isolate marks (`isolate`); the switch shows English in its own name
 * (`lang="en"`) and the brand name is data too.
 * `ignore` removes more data, e.g. the admin's option lists of categories, colors and sizes, which
 * an `<option>` can't wrap in `<bdi>`.
 */
async function englishUiWords(page: Page, ignore: string): Promise<string[]> {
  const text = await page.evaluate(
    (selector) =>
      ['header', 'main', 'footer']
        .flatMap((tag) => [...document.querySelectorAll(tag)])
        .map((region) => {
          const copy = region.cloneNode(true) as HTMLElement
          copy.querySelectorAll(selector).forEach((node) => node.remove())
          return copy.textContent ?? ''
        })
        .join(' '),
    ['bdi', '[lang="en"]', 'script', 'style', ignore].filter(Boolean).join(', '),
  )
  const ui = text.replaceAll(/\u2068[^\u2069]*\u2069/g, ' ')
  return (ui.match(/[A-Za-z]{2,}/g) ?? []).filter((word) => word !== BRAND)
}

/** The page is in Arabic, right to left, with no English UI words outside data. */
export async function expectNoEnglishUi(page: Page, ignore = '') {
  await expectArabic(page)
  expect(await englishUiWords(page, ignore), `English UI words on ${page.url()}`).toEqual([])
}
