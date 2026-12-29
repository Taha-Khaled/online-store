import type { NextConfig } from 'next'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is not set. Copy .env.example to .env.local.`)
  }
  return value
}

// Fail at startup when the server-only API address is missing (src/lib/config.ts validates it fully).
requireEnv('API_BASE_URL')
const imagesBaseUrl = new URL(requireEnv('IMAGES_BASE_URL'))

const nextConfig: NextConfig = {
  // A self-contained server.js with only the packages it needs, deployed by .github/workflows/deploy-frontend.yml.
  output: 'standalone',
  images: {
    remotePatterns: [new URL(`${imagesBaseUrl.origin}/images/**`)],
    dangerouslyAllowLocalIP: LOCAL_HOSTS.has(imagesBaseUrl.hostname),
  },
}

export default nextConfig
