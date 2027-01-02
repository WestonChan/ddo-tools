import { expect, test, type Locator, type Page } from '@playwright/test'

async function openSpecimen(page: Page, title: string): Promise<Locator> {
  await page.goto('/dev/components')
  return specimenPane(page, title)
}

async function specimenPane(page: Page, title: string): Promise<Locator> {
  const pane = page
    .locator('.component-gallery__specimen')
    .filter({ has: page.locator(`.component-gallery__specimen-title:text-is("${title}")`) })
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

function apiRequests(page: Page): string[] {
  const requests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/v1/')) requests.push(request.url())
  })
  return requests
}

test('Makes links open item, augment and upgraded item cards without fetching', async ({
  page,
}) => {
  const requests = apiRequests(page)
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

test('quest offers open the vendor, price list and augment without fetching', async ({ page }) => {
  const requests = apiRequests(page)
  const quest = await openSpecimen(page, 'Quest with sellers card')
  const offers = quest.locator('[data-section-key="vendor-offers"]')
  await expect(offers).toHaveCount(2)
  await checkCard(page, offers.last().locator('h3 .resources-hover-anchor'), 'vendor')
  await checkCard(
    page,
    offers.last().locator('.cost-line__name .resources-hover-anchor'),
    'itemList',
  )
  await checkCard(
    page,
    offers.first().locator('[data-card-piece="list-name"] .resources-hover-anchor').last(),
    'augment',
  )
  expect(requests).toEqual([])
})

test('vendor locations open their quest or event without fetching', async ({ page }) => {
  const requests = apiRequests(page)
  await page.goto('/dev/components')
  for (const [title, kind] of [
    ['Vendor in a quest card', 'quest'],
    ['Vendor at an event card', 'event'],
  ]) {
    const vendor = await specimenPane(page, title)
    await checkCard(page, vendor.locator('.detail-card__fact .resources-hover-anchor'), kind)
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
  const requests = apiRequests(page)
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
