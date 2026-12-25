import { defineConfig } from '@playwright/test'
import devServerConfiguration from './playwright.config'

const port = Number(process.env.DDO_E2E_PORT ?? 5182)
const origin = `http://127.0.0.1:${port}`

export default defineConfig({
  ...devServerConfiguration,
  testDir: './e2e/browser-copy',
  testIgnore: [],
  use: {
    ...devServerConfiguration.use,
    baseURL: `${origin}/`,
    launchOptions: { args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] },
  },
  webServer: {
    command: 'node scripts/preview-for-tests.mjs',
    url: origin,
    env: { DDO_E2E_PORT: String(port) },
    timeout: 120_000,
    reuseExistingServer: false,
  },
})
