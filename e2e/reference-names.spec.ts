import { expect, test, type Locator, type Page } from '@playwright/test'

async function openSpecimen(page: Page, title: string): Promise<Locator> {
  await page.goto('/dev/components')
  const pane = page
    .locator('.component-gallery__specimen')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
    .locator('.detail-card--pane')
  await pane.waitFor()
  return pane
}

async function checkCard(page: Page, link: Locator, kind: string): Promise<void> {
  const name = (await link.textContent())!
  const card = page.locator('.hover-card[data-kind="' + kind + '"]')
  await link.hover()
  await expect(card.locator('.detail-card__name')).toHaveText(name)
  await link.click()
  await expect(card).toHaveCount(0)
  await link.click()
  await expect(card.locator('.detail-card__name')).toHaveText(name)
  await link.click()
  await expect(card).toHaveCount(0)
}

test('Makes links open item, augment and upgraded item cards without fetching', async ({
  page,
}) => {
  const requests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/v1/')) requests.push(request.url())
  })
  const recipes = await openSpecimen(page, 'Recipe outputs and costs')
  for (const [title, kind] of [
    ['Gallery Mixed Costs Recipe', 'item'],
    ['Gallery Augment Recipe', 'augment'],
    ['Gallery Item Upgrade Recipe', 'item'],
  ]) {
    const row = recipes.locator('.resources-recipe-row').filter({ hasText: title })
    const link = row.locator('.resources-recipe-row__makes .resources-hover-anchor')
    await expect(link).toHaveCount(1)
    await checkCard(page, link, kind)
  }
  expect(requests).toEqual([])
})
test('vendor prices open their list, rule and item cards', async ({ page }) => {
  const pane = await openSpecimen(page, 'Vendor accepted items')
  const prices = pane.locator('[data-section-key="items"] .cost-line__name .resources-hover-anchor')
  const kinds = ['itemList', 'itemRule', 'itemList', 'item']
  await expect(prices).toHaveCount(kinds.length)
  for (const [index, kind] of kinds.entries()) await checkCard(page, prices.nth(index), kind)
})

test('a stat opens its own card from the gallery without fetching', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/v1/')) requests.push(request.url())
  })
  const pane = await openSpecimen(page, 'Stats by slug card')
  const stats = pane.locator('[data-section-key="granted-stats"]')
  const name = stats.getByText('Sonic Spell Power', { exact: true })
  await expect(name).toBeVisible()
  await checkCard(page, name, 'enchantment')
  expect(requests).toEqual([])
})

test('crafting slot headings open their system in the gallery', async ({ page }) => {
  const pane = await openSpecimen(page, 'Colour and crafting slots')
  const heading = pane.locator('.resources-set-tier-heading .resources-hover-anchor').first()
  await expect(heading).toBeVisible()
  await checkCard(page, heading, 'craftingSystem')
})
