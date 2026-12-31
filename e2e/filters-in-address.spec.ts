import { expect, test, type Locator, type Page } from '@playwright/test'
import { capturedAnswer, capturedParameter } from '../src/test/capturedAnswer'
import ring from '../src/features/resources/queries/fixtures/item-adversion.json' with { type: 'json' }
import rings from '../src/features/resources/queries/fixtures/items-match-adversion-set-tier.json' with { type: 'json' }

const rejection = 'src/lib/api/fixtures/rejected-retired-pack.json'
const retiredPack = capturedParameter(rejection, 'pack')
const items = '/resources/items'

test.beforeEach(async ({ context }) => {
  await context.route(/\/v1\/items\?/, (route) =>
    route.fulfill(
      new URL(route.request().url()).searchParams.get('pack') === retiredPack
        ? capturedAnswer(rejection)
        : { json: rings },
    ),
  )
})

function rare(page: Page): Locator {
  return page.getByRole('button', { name: 'Rare only', exact: true })
}
function search(page: Page): Locator {
  return page.getByRole('searchbox', { name: 'Search items', exact: true })
}

test('a linked list survives edits and a reload after another tab changes the saved list', async ({
  page,
  context,
}) => {
  await page.goto(items + '?q=ring&include_crafting=false')
  await search(page).waitFor()
  await expect(search(page)).toHaveValue('ring')
  await rare(page).click()
  await expect(page).toHaveURL(items + '?include_crafting=false&rare=true&q=ring')
  const tab = await context.newPage()
  await tab.goto(items)
  await rare(tab).waitFor()
  await expect(rare(tab)).toHaveAttribute('aria-pressed', 'true')
  await expect(search(tab)).toHaveValue('')
  await expect(tab).toHaveURL(items + '?include_crafting=false&rare=true')
  await rare(tab).click()
  await expect(tab).toHaveURL(items + '?include_crafting=false')
  await page.reload()
  await search(page).waitFor()
  await expect(search(page)).toHaveValue('ring')
  await rare(page).waitFor()
  await expect(rare(page)).toHaveAttribute('aria-pressed', 'true')
  await page.route('**/v1/effects?*', (route) =>
    route.fulfill(capturedAnswer('src/features/resources/queries/fixtures/effects-page.json')),
  )
  await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
  await expect(
    page.getByRole('checkbox', { name: 'Include crafting options', exact: true }),
  ).toHaveJSProperty('checked', false)
})

test('Back restores a plain visit and Forward restores the link', async ({ page }) => {
  await page.goto(items)
  await rare(page).waitFor()
  await expect(rare(page)).toHaveAttribute('aria-pressed', 'false')
  await page.goto(items + '?rare=true')
  await rare(page).waitFor()
  await expect(rare(page)).toHaveAttribute('aria-pressed', 'true')
  await page.goBack()
  await rare(page).waitFor()
  await expect(rare(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page).toHaveURL(items)
  await page.goForward()
  await rare(page).waitFor()
  await expect(rare(page)).toHaveAttribute('aria-pressed', 'true')
})

test('typing limits history replacements and adds no entry', async ({ page }) => {
  await page.goto(items)
  await search(page).focus()
  const length = await page.evaluate(() => {
    const replace = history.replaceState.bind(history)
    history.replaceState = (...args) => {
      performance.mark('address-write')
      replace(...args)
    }
    return history.length
  })
  const query = 'ring of spell storing'
  await search(page).pressSequentially(query)
  await expect(page).toHaveURL(items + '?' + new URLSearchParams({ q: query }))
  expect(await page.evaluate(() => history.length)).toBe(length)
  const times = await page.evaluate(() =>
    performance.getEntriesByName('address-write').map((mark) => mark.startTime),
  )
  expect(times.length).toBeGreaterThan(0)
  expect(times.length).toBeLessThanOrEqual(2 + (times.at(-1)! - times[0]) / 500)
})

test('opening an item adds one entry and Back keeps edits in that visit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(items + '?rare=true')
  await rare(page).waitFor()
  await expect(rare(page)).toHaveAttribute('aria-pressed', 'true')
  const length = await page.evaluate(() => history.length)
  await page.getByRole('row', { name: new RegExp(ring.name) }).click()
  await page.getByRole('heading', { name: ring.name, exact: true }).waitFor()
  expect(await page.evaluate(() => history.length)).toBe(length + 1)
  await expect(page).toHaveURL(items + '/' + ring.slug + '?rare=true')
  await rare(page).click()
  await expect(page).toHaveURL(items + '/' + ring.slug)
  await page.goBack()
  await expect(page).toHaveURL(items)
  await rare(page).waitFor()
  await expect(rare(page)).toHaveAttribute('aria-pressed', 'false')
})

test('a direct item address keeps readable parts and Back leaves the page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.goto(items + '/' + ring.slug + '?unknown=x&rare=true&min_level=oops')
  await page.getByRole('heading', { name: ring.name, exact: true }).waitFor()
  await expect(page).toHaveURL(items + '/' + ring.slug + '?rare=true')
  await rare(page).click()
  await expect(page).toHaveURL(items + '/' + ring.slug)
  await page.goBack()
  await expect(page).toHaveURL('/')
})

test('a retired pack can be removed from a link', async ({ page }) => {
  await page.goto(items + '?' + new URLSearchParams({ pack: retiredPack }))
  await page.getByText('It was renamed or removed since this filter was set.').waitFor()
  await page.getByRole('button', { name: 'Remove from Pack', exact: true }).click()
  await expect(page).toHaveURL(items)
})

test('repeated Resources clicks keep one history entry and its filters', async ({ page }) => {
  await page.goto('/')
  const resources = page.getByRole('link', { name: 'Resources', exact: true })
  await resources.click()
  await rare(page).click()
  await expect(page).toHaveURL('/resources?rare=true')
  const length = await page.evaluate(() => history.length)
  for (let count = 0; count < 3; count++) {
    await resources.click()
    await expect(page).toHaveURL('/resources?rare=true')
    await rare(page).waitFor()
    await expect(rare(page)).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => history.length)).toBe(length)
  }
  await page.goBack()
  await expect(page).toHaveURL('/')
})

test('Resources returns to the top without losing the second page or adding history', async ({
  page,
}) => {
  const rows = Array.from({ length: 201 }, (_, index) => ({
    ...rings.items[0],
    slug: `test-${index + 1}`,
    name: `Item ${String(index + 1).padStart(3, '0')}`,
  }))
  const offsets: number[] = []
  await page.route(/\/v1\/items\?/, (route) => {
    const offset = Number(new URL(route.request().url()).searchParams.get('offset'))
    offsets.push(offset)
    return route.fulfill({
      json: { total: rows.length, offset, limit: 200, items: rows.slice(offset, offset + 200) },
    })
  })
  await page.goto(items)
  const body = page.locator('.resources-picker .ledger-body')
  const first = page.getByRole('row', { name: /Item 001/ })
  const last = page.getByRole('row', { name: /Item 201/ })
  const resources = page.getByRole('link', { name: 'Resources', exact: true })
  const recorded = (): Promise<number | undefined> =>
    page.evaluate(() => {
      const stored = sessionStorage.getItem('ddo-tools:resource-list-tab-state:items')
      return stored ? JSON.parse(stored).scrollTop?.value : undefined
    })
  await first.waitFor()
  const length = await page.evaluate(() => history.length)
  for (let click = 0; click < 2; click++) {
    await body.evaluate((element) => element.scrollTo(0, element.scrollHeight))
    await last.waitFor()
    await body.evaluate((element) => element.scrollTo(0, element.scrollHeight))
    await expect(last).toBeInViewport()
    const bottom = await body.evaluate((element) => element.scrollTop)
    expect(bottom).toBeGreaterThan(0)
    await expect.poll(recorded).toBe(bottom)
    expect(offsets).toEqual([0, 200])
    await resources.click()
    await expect(first).toBeInViewport()
    await expect.poll(recorded).toBe(0)
    expect(await page.evaluate(() => history.length)).toBe(length)
    expect(offsets).toEqual([0, 200])
  }
  await page.reload()
  await first.waitFor()
  await expect(first).toBeInViewport()
  await expect(body).toHaveJSProperty('scrollTop', 0)
})

test('the gallery filter row leaves the address alone', async ({ page }) => {
  await page.goto('/dev/components')
  const specimen = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: 'Every chip', exact: true }) })
  const toggle = specimen.getByRole('button', { name: 'Rare only', exact: true })
  const before = await toggle.getAttribute('aria-pressed')
  await toggle.click()
  await expect(toggle).not.toHaveAttribute('aria-pressed', before!)
  await expect(page).toHaveURL('/dev/components')
})
