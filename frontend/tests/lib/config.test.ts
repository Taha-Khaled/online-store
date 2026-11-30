import { afterEach, describe, expect, it } from 'vitest'
import { getConfig } from '@/lib/config'
import { setTestEnv } from '../helpers/env'

afterEach(() => setTestEnv())

describe('getConfig', () => {
  it('returns both URLs without a trailing slash', () => {
    process.env.API_BASE_URL = 'https://api.example.com/'
    process.env.IMAGES_BASE_URL = 'https://img.example.com//'
    expect(getConfig()).toEqual({
      apiBaseUrl: 'https://api.example.com',
      imagesBaseUrl: 'https://img.example.com',
    })
  })

  it.each(['API_BASE_URL', 'IMAGES_BASE_URL'] as const)('names %s when it is missing', (name) => {
    delete process.env[name]
    expect(() => getConfig()).toThrow(`${name} is not set.`)
  })

  it('treats a blank value as missing', () => {
    process.env.API_BASE_URL = '   '
    expect(() => getConfig()).toThrow('API_BASE_URL is not set.')
  })

  it.each(['localhost:5103', '/api', 'ftp://files.example.com'])('rejects %s as not an absolute http(s) URL', (value) => {
    process.env.IMAGES_BASE_URL = value
    expect(() => getConfig()).toThrow('IMAGES_BASE_URL must be an absolute http or https URL.')
  })
})
