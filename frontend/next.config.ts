import type { NextConfig } from 'next'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

function readImagesBaseUrl(): URL {
  const raw = process.env.IMAGES_BASE_URL
  if (!raw) {
    throw new Error('IMAGES_BASE_URL is not set. Copy .env.example to .env.local.')
  }
  return new URL(raw)
}

const imagesBaseUrl = readImagesBaseUrl()
const imagesOrigin = imagesBaseUrl.origin

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [new URL(`${imagesOrigin}/images/**`)],
    dangerouslyAllowLocalIP: LOCAL_HOSTS.has(imagesBaseUrl.hostname),
  },
}

export default nextConfig
