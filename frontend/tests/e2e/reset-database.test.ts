import { describe, expect, it } from 'vitest'
import { parseResetTarget } from '../../e2e/reset-database.mjs'

const VALID = 'Server=localhost\\MSSQLSERVER01;Database=OnlineStore_E2E;Integrated Security=true;TrustServerCertificate=true'

describe('parseResetTarget', () => {
  it('returns the server for the e2e database with Windows authentication', () => {
    expect(parseResetTarget(VALID)).toEqual({ server: 'localhost\\MSSQLSERVER01' })
  })

  it('accepts Data Source, Initial Catalog, Trusted_Connection and any letter case', () => {
    const connection = 'data source=.\\SQL;initial catalog=onlinestore_e2e;Trusted_Connection=Yes'
    expect(parseResetTarget(connection)).toEqual({ server: '.\\SQL' })
  })

  it('refuses a missing connection string', () => {
    expect(() => parseResetTarget(undefined)).toThrow('E2E_SQL_CONNECTION is not set.')
  })

  it.each([
    ['the developer database', 'Server=s;Database=OnlineStore;Integrated Security=true'],
    ['another database', 'Server=s;Database=Other;Integrated Security=true'],
    ['no database', 'Server=s;Integrated Security=true'],
  ])('refuses %s', (_, connection) => {
    expect(() => parseResetTarget(connection)).toThrow(/must use Database=OnlineStore_E2E/)
  })

  it.each([
    ['SQL authentication', 'Server=s;Database=OnlineStore_E2E;User Id=sa;Password=x'],
    ['Integrated Security=false', 'Server=s;Database=OnlineStore_E2E;Integrated Security=false'],
  ])('refuses %s', (_, connection) => {
    expect(() => parseResetTarget(connection)).toThrow(/Integrated Security=true/)
  })

  it('refuses a connection without a server', () => {
    expect(() => parseResetTarget('Database=OnlineStore_E2E;Integrated Security=true')).toThrow(/name its server/)
  })
})
