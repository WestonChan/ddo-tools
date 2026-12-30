import { defineConfig, devices } from '@playwright/test'
import devServerConfiguration, { offlineChromium } from './playwright.config'

const port = Number(process.env.DDO_E2E_PORT ?? 5182)
const PUBLISHED_COPY_SPEC = '**/e2e/browser-copy/published.spec.ts'
const origin = `http://127.0.0.1:${port}`

export default defineConfig({
  ...devServerConfiguration,
  testDir: './e2e/browser-copy',
  testIgnore: [],
  use: { ...devServerConfiguration.use, baseURL: `${origin}/` },
  projects: [
    {
      name: 'stand-in',
      testIgnore: PUBLISHED_COPY_SPEC,
      use: offlineChromium,
    },
    {
      name: 'published-chromium',
      testMatch: PUBLISHED_COPY_SPEC,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'published-webkit',
      testMatch: PUBLISHED_COPY_SPEC,
      use: { ...devices['Desktop Safari'] },
    },
  ],
  webServer: {
    command: 'node scripts/preview-for-tests.mjs',
    url: origin,
    env: { DDO_E2E_PORT: String(port) },
    timeout: 120_000,
    reuseExistingServer: false,
  },
})
