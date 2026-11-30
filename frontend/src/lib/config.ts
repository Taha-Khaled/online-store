import 'server-only'

export interface StoreConfig {
  /** Base URL of the store API, without a trailing slash. */
  apiBaseUrl: string
  /** Origin that serves product images (`/images/**`), without a trailing slash. */
  imagesBaseUrl: string
}

type ConfigVariable = 'API_BASE_URL' | 'IMAGES_BASE_URL'

function readUrl(name: ConfigVariable): string {
  const raw = process.env[name]?.trim()
  if (!raw) {
    throw new Error(`${name} is not set.`)
  }
  if (!URL.canParse(raw)) {
    throw new Error(`${name} must be an absolute http or https URL.`)
  }
  const { protocol } = new URL(raw)
  if (protocol !== 'http:' && protocol !== 'https:') {
    throw new Error(`${name} must be an absolute http or https URL.`)
  }
  return raw.replace(/\/+$/, '')
}

/** Server-only configuration, validated on every read (cheap) so a bad value fails loudly. */
export function getConfig(): StoreConfig {
  return {
    apiBaseUrl: readUrl('API_BASE_URL'),
    imagesBaseUrl: readUrl('IMAGES_BASE_URL'),
  }
}
