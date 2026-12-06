import { expect } from '@playwright/test'
import { test } from './capturedApi'
import capturedRejection from '../src/lib/api/fixtures/rejected-sort.json' with { type: 'json' }
import capturedItem from '../src/features/resources/queries/fixtures/item-stolen-necklace-level-25.json' with { type: 'json' }

test('replays captured success and rejection bodies without reaching the API', async ({
  page,
  capturedApi,
}) => {
  await capturedApi([
    'src/lib/api/fixtures/rejected-sort.json',
    'src/features/resources/queries/fixtures/item-stolen-necklace-level-25.json',
  ])
  await page.goto('/')
  const responses = await page.evaluate(async (slug) => {
    const request = async (path: string): Promise<{ status: number; body: unknown }> => {
      const response = await fetch(`https://captured-api.invalid/v1/${path}`)
      return { status: response.status, body: await response.json() }
    }
    return [await request('items?sort=bogus'), await request(`items/${slug}`)]
  }, capturedItem.slug)
  expect(responses).toEqual([
    { status: 400, body: capturedRejection },
    { status: 200, body: capturedItem },
  ])
})
