export const TEST_API_BASE_URL = 'http://api.test'

export function setTestEnv() {
  process.env.API_BASE_URL = TEST_API_BASE_URL
  process.env.IMAGES_BASE_URL = TEST_API_BASE_URL
}
