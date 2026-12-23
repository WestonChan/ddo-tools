import { test as base, expect } from '@playwright/test'
import { capturedAnswer, capturedRequest } from '../src/test/capturedAnswer'

export const test = base.extend<{ capturedApi: (files: string[]) => Promise<void> }>({
  capturedApi: async ({ context }, provideFixture) => {
    const unexpected: string[] = []
    await provideFixture(async (files) => {
      const captures = files.map((file) => ({
        path: capturedRequest(file).path,
        answer: capturedAnswer(file),
      }))
      await context.route('**/v1/**', async (route) => {
        const url = new URL(route.request().url())
        const capture = captures.find(({ path }) => path === `${url.pathname}${url.search}`)
        if (!capture || route.request().method() !== 'GET') {
          unexpected.push(`${route.request().method()} ${url.pathname}${url.search}`)
          await route.abort('failed')
          return
        }
        await route.fulfill(capture.answer)
      })
    })
    expect(unexpected, 'Unexpected API requests; add a real capture to the manifest').toEqual([])
  },
})
