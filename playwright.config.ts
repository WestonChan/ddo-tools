import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.DDO_E2E_PORT ?? 5181)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid DDO_E2E_PORT')
const origin = `http://127.0.0.1:${port}`

export const offlineChromium = {
  ...devices['Desktop Chrome'],
  launchOptions: { args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] },
}

export default defineConfig({
  testDir: './e2e',
  globalTeardown: './scripts/check-api-captures.mjs',
  testIgnore: 'browser-copy/**',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI
    ? [
        ['github'],
        ['json', { outputFile: `${process.env.DDO_E2E_ARTIFACTS ?? 'test-results'}/report.json` }],
      ]
    : [
        ['list'],
        [
          'html',
          {
            open: 'never',
            outputFolder: `${process.env.DDO_E2E_ARTIFACTS ?? 'playwright-report'}/report`,
          },
        ],
      ],
  outputDir: process.env.DDO_E2E_ARTIFACTS
    ? `${process.env.DDO_E2E_ARTIFACTS}/results`
    : 'test-results',
  use: {
    baseURL: `${origin}/`,
    trace: {
      mode: 'retain-on-failure',
      screenshots: true,
      snapshots: false,
      sources: true,
    },
    screenshot: 'only-on-failure',
    ...(process.env.PLAYWRIGHT_WS_ENDPOINT
      ? { connectOptions: { wsEndpoint: process.env.PLAYWRIGHT_WS_ENDPOINT } }
      : {}),
  },
  projects: [
    {
      name: 'chromium',
      use: offlineChromium,
    },
  ],
  webServer: {
    command: 'node scripts/develop.mjs --test',
    url: `${origin}/__development_ready`,
    timeout: 120_000,
    reuseExistingServer: false,
  },
})
