import { expect, it } from 'vitest'
import configuration from '../../playwright.config'

it('keeps evidence from the first failed browser attempt without requiring retries', () => {
  expect(configuration.use?.trace).toBe('retain-on-failure')
  expect(configuration.use?.screenshot).toBe('only-on-failure')
})
