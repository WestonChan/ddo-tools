import { listedItem, pinnedItemFixtures } from './itemFixtures'
import { expect, test, type Locator, type Page } from '@playwright/test'
import capturedRing from '../src/features/resources/queries/fixtures/item-adversion.json' with { type: 'json' }

async function hoverItem(page: Page): Promise<{ row: Locator; card: Locator }> {
  const items = [capturedRing, ...pinnedItemFixtures]
  await page.route('**/v1/items?*', (route) =>
    route.fulfill({
      json: { total: items.length, limit: 200, offset: 0, items: items.map(listedItem) },
    }),
  )
  for (const item of items)
    await page.route(`**/v1/items/${item.slug}`, (route) => route.fulfill({ json: item }))
  await page.goto('/resources/items')
  const row = page.locator(`[data-row-key="${capturedRing.slug}"]`)
  await row.hover({ position: { x: 16, y: 12 } })
  const card = page.locator('.hover-card[data-kind="item"]')
  await expect(card.locator('.detail-card__name')).toHaveText(capturedRing.name)
  return { row, card }
}

async function pinItem(page: Page): Promise<{ row: Locator; card: Locator }> {
  const item = await hoverItem(page)
  await page.keyboard.press('Alt')
  await expect(item.card).toBeFocused()
  return item
}

for (const pointer of ['anchor', 'card', 'neither']) {
  test(`unpin keeps the item until the pointer leaves when over ${pointer}`, async ({ page }) => {
    const { row, card } = await pinItem(page)
    const position = await card.boundingBox()
    if (!position) throw new Error('Missing item card')
    if (pointer === 'card') {
      const overRow = await card.evaluate((element) => {
        const bounds = element.getBoundingClientRect()
        for (const row of document.querySelectorAll('.ledger-row')) {
          if (element.contains(row)) continue
          const rect = row.getBoundingClientRect()
          const x = bounds.left + 5
          const y = rect.top + rect.height / 2
          if (x > rect.left && x < rect.right && y > bounds.top + 5 && y < bounds.bottom - 5)
            return { x, y }
        }
        throw new Error('No row underneath the card')
      })
      await page.mouse.move(overRow.x, overRow.y)
      expect(await card.evaluate((element) => element.matches(':hover'))).toBe(true)
    } else if (pointer === 'neither') await page.mouse.move(1, 1)
    await page.keyboard.press('Alt')
    await expect(card.getByText(/^(Alt|Option) to pin$/)).toBeVisible()
    await expect(row).not.toHaveAttribute('data-hover-card-pinned')
    expect(await card.boundingBox()).toEqual(position)
    if (pointer === 'card') {
      expect(await card.evaluate((element) => element.matches(':hover'))).toBe(true)
      await page.mouse.move(position.x + 6, position.y + 10)
    } else if (pointer === 'anchor') await row.hover({ position: { x: 18, y: 12 } })
    await expect(card.locator('.detail-card__name')).toHaveText(capturedRing.name)
    await page.mouse.move(3, 3)
    await expect(card).toHaveCount(0)
  })
}

test('a layout change under a still pointer keeps the released card in place', async ({ page }) => {
  const { card, row } = await pinItem(page)
  await page.keyboard.press('Alt')
  await expect(card.getByText(/^(Alt|Option) to pin$/)).toBeVisible()
  const position = await card.boundingBox()
  await row.evaluate((element) => {
    element.style.visibility = 'hidden'
  })
  await expect(row).toBeHidden()
  await expect.poll(() => row.evaluate((element) => element.matches(':hover'))).toBe(false)
  await expect(card.locator('.detail-card__name')).toHaveText(capturedRing.name)
  expect(await card.boundingBox()).toEqual(position)
  await page.mouse.move(1, 1)
  await expect(card).toHaveCount(0)
})
