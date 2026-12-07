import { defineConfig, devices } from '@playwright/test'

const API_URL = 'http://localhost:5103'
const STORE_URL = 'http://localhost:3000'

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is not set. See specs/005-frontend-store/quickstart.md "End-to-end tests".`)
  }
  return value
}

function e2eConnectionString(): string {
  const connection = requireEnv('E2E_SQL_CONNECTION')
  const database = /(?:^|;)\s*(?:Database|Initial Catalog)\s*=\s*([^;]+)/i.exec(connection)?.[1]?.trim()
  if (!database) {
    throw new Error('E2E_SQL_CONNECTION must name its database (Database=...).')
  }
  if (database.toLowerCase() === 'onlinestore') {
    throw new Error('E2E_SQL_CONNECTION must not use the developer database OnlineStore; use OnlineStore_E2E.')
  }
  return connection
}

const apiEnv = {
  ...process.env,
  ConnectionStrings__Store: e2eConnectionString(),
  Seed__AdminPassword: requireEnv('E2E_ADMIN_PASSWORD'),
  Seed__CustomerPassword: requireEnv('E2E_CUSTOMER_PASSWORD'),
} as Record<string, string>

const storeEnv = {
  ...process.env,
  API_BASE_URL: API_URL,
  IMAGES_BASE_URL: API_URL,
} as Record<string, string>

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  // One worker: specs run one after another. The admin specs (007) depend on this: they change the
  // catalog that browse.spec counts and clean up afterwards, so they must never run alongside it
  // (e2e/fixtures.ts `adminTest` fails at once with more than one worker).
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: STORE_URL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Every run starts from a fresh seed: drop OnlineStore_E2E first; the API re-creates and seeds it
      // (specs/006-frontend-shopping/research.md R12).
      command: 'node e2e/reset-database.mts && dotnet run --project ../backend/src/Store.API --launch-profile http',
      url: `${API_URL}/api/categories`,
      env: apiEnv,
      // Never reuse an API already on 5103: it may be running against the developer database.
      reuseExistingServer: false,
      timeout: 240_000,
    },
    {
      command: 'npm run build && npm run start',
      url: STORE_URL,
      env: storeEnv,
      reuseExistingServer: false,
      timeout: 300_000,
    },
  ],
})
