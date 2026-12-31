import { expect, test } from '@playwright/test'
import capturedArmor from '../../src/features/resources/queries/fixtures/item-beholder-plate-armor.json' with { type: 'json' }
import { readPairDescription } from '../../src/lib/browserCopy/pairDescription'
import { PUBLISHED_COPY_ADDRESS } from '../../src/lib/browserCopy/readableCopy'

test.describe.configure({ mode: 'serial' })

test('the published copy gives the answers this site was written for', async ({ request }) => {
  const response = await request.get(`${PUBLISHED_COPY_ADDRESS}latest.json`)
  expect(response.status()).toBe(200)
  expect(
    readPairDescription(await response.json()).refusal,
    'Visitors keep older data, or ask the server, until this site reads the published copy: capture openapi/v1.json again and follow the order in docs/browser-copy.md',
  ).toBeNull()
})

test('the site lists, searches and opens items from the published copy', async ({
  page,
  context,
}) => {
  test.setTimeout(120_000)
  const serverRequests: string[] = []
  await context.route('**/v1/**', async (route) => {
    serverRequests.push(route.request().url())
    await route.abort('failed')
  })
  await page.goto('/resources/items')
  const itemRows = page.getByRole('table', { name: 'items list', exact: true }).getByRole('row')
  await expect(async () => expect(await itemRows.count()).toBeGreaterThan(10)).toPass({
    timeout: 90_000,
  })
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).fill(capturedArmor.name)
  await itemRows.filter({ hasText: capturedArmor.name }).first().click()
  const details = page.getByRole('region', { name: 'Item details', exact: true })
  await expect(
    details.getByRole('heading', { name: capturedArmor.name, exact: true }),
  ).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/resources/items/${capturedArmor.slug}(?:\\?.*)?$`))
  expect(serverRequests).toEqual([])
})
