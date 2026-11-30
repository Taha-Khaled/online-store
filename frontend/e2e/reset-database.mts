import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

// Drops the e2e database before every Playwright run, so the API re-creates and re-seeds it on
// start (specs/006-frontend-shopping/research.md R12). Runs before the API starts, as part of the
// API's webServer command. Only `OnlineStore_E2E` can ever be dropped: the name in the SQL is this
// constant, never a value from the environment.

export const E2E_DATABASE = 'OnlineStore_E2E'

const SERVER_KEYS = ['server', 'data source', 'address', 'addr']
const DATABASE_KEYS = ['database', 'initial catalog']
const TRUSTED_KEYS = ['integrated security', 'trusted_connection']
const TRUSTED_VALUES = ['true', 'yes', 'sspi']

const DROP_SQL =
  `IF DB_ID(N'${E2E_DATABASE}') IS NOT NULL BEGIN ` +
  `ALTER DATABASE [${E2E_DATABASE}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; ` +
  `DROP DATABASE [${E2E_DATABASE}]; END`

function parseConnection(connection: string): Map<string, string> {
  const parts = new Map<string, string>()
  for (const part of connection.split(';')) {
    const separator = part.indexOf('=')
    if (separator <= 0) continue
    parts.set(part.slice(0, separator).trim().toLowerCase(), part.slice(separator + 1).trim())
  }
  return parts
}

function firstValue(parts: Map<string, string>, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = parts.get(key)
    if (value) return value
  }
  return undefined
}

/** The SQL Server to connect to; throws unless the connection targets `OnlineStore_E2E` with Windows auth. */
export function parseResetTarget(connection: string | undefined): { server: string } {
  if (!connection) throw new Error('E2E_SQL_CONNECTION is not set.')
  const parts = parseConnection(connection)

  const database = firstValue(parts, DATABASE_KEYS)
  if (database?.toLowerCase() !== E2E_DATABASE.toLowerCase()) {
    throw new Error(`E2E_SQL_CONNECTION must use Database=${E2E_DATABASE}; refusing to drop "${database ?? '(none)'}".`)
  }

  const trusted = firstValue(parts, TRUSTED_KEYS)?.toLowerCase()
  if (!trusted || !TRUSTED_VALUES.includes(trusted)) {
    throw new Error('E2E_SQL_CONNECTION must use Integrated Security=true (Windows authentication).')
  }

  const server = firstValue(parts, SERVER_KEYS)
  if (!server) throw new Error('E2E_SQL_CONNECTION must name its server (Server=...).')
  return { server }
}

function dropDatabase(server: string): number {
  const result = spawnSync('sqlcmd', ['-S', server, '-d', 'master', '-E', '-C', '-b', '-Q', DROP_SQL], {
    stdio: 'inherit',
  })
  if (result.error) {
    console.error(`Could not run sqlcmd: ${result.error.message}`)
    return 1
  }
  return result.status ?? 1
}

function main(): void {
  try {
    const { server } = parseResetTarget(process.env.E2E_SQL_CONNECTION)
    const status = dropDatabase(server)
    if (status !== 0) process.exit(status)
    console.log(`Dropped ${E2E_DATABASE} (if it existed); the API will re-create and seed it.`)
  } catch (error) {
    console.error((error as Error).message)
    process.exit(1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
