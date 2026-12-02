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
