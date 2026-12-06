import { test as base, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { manifest } from '../scripts/api-captures.mjs'

export const test = base.extend<{ capturedApi: (files: string[]) => Promise<void> }>({
  capturedApi: async ({ context }, provideFixture) => {
    const unexpected: string[] = []
    await provideFixture(async (files) => {
      const captures = await Promise.all(
        files.map(async (file) => {
          const capture = (manifest as Record<string, string | { path: string; status: number }>)[
            file
          ]
          if (!capture) throw new Error(`Unknown API capture: ${file}`)
          const { path, status } =
            typeof capture === 'string' ? { path: capture, status: 200 } : capture
          return { path, status, body: await readFile(resolve(file), 'utf8') }
        }),
      )
      await context.route('**/v1/**', async (route) => {
        const url = new URL(route.request().url())
        const capture = captures.find(({ path }) => path === `${url.pathname}${url.search}`)
        if (!capture || route.request().method() !== 'GET') {
          unexpected.push(`${route.request().method()} ${url.pathname}${url.search}`)
          await route.abort('failed')
          return
        }
        await route.fulfill({
          status: capture.status,
          contentType: 'application/json',
          body: capture.body,
        })
      })
    })
    expect(unexpected, 'Unexpected API requests; add a real capture to the manifest').toEqual([])
  },
})
