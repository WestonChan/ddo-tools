import { expect, it } from 'vitest'
import configuration from '../../playwright.config'

it('keeps the first failure’s evidence without DOM snapshots even when retries are disabled', () => {
  expect(configuration.use?.trace).toEqual({
    mode: 'retain-on-failure',
    screenshots: true,
    snapshots: false,
    sources: true,
  })
  expect(configuration.use?.screenshot).toBe('only-on-failure')
})
