import initial from '../src/features/resources/queries/fixtures/data-build-search-base.json' with { type: 'json' }
import ring from '../src/features/resources/queries/fixtures/data-build-search-ring.json' with { type: 'json' }
import byName from '../src/features/resources/queries/fixtures/data-build-search-name.json' with { type: 'json' }
import pack from '../src/features/resources/queries/fixtures/data-build-search-pack.json' with { type: 'json' }
import { expect, test, type Locator } from '@playwright/test'

async function textGeometry(
  label: Locator,
): Promise<{ width: number; spaces: number[]; height: number }> {
  return label.evaluate((element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    const { width } = range.getBoundingClientRect()
    const spaces: number[] = []
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const match of (node.textContent ?? '').matchAll(/ /g)) {
        range.setStart(node, match.index)
        range.setEnd(node, match.index + 1)
        spaces.push(range.getBoundingClientRect().width)
      }
    }
    return {
      width,
      spaces,
      height: element.closest('[role=option],.ledger-row')!.getBoundingClientRect().height,
    }
  })
}

test('menu marks preserve label width, spaces and row height', async ({ page }) => {
  await page.goto('/dev/components')
  const specimen = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: 'Every chip', exact: true }) })
  await specimen.getByRole('button', { name: 'Raid', exact: true }).click()
  const label = page.locator('.combobox-option-label').filter({ hasText: /^A gallery raid$/ })
  await expect(label).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const before = await textGeometry(label)
  await page.getByRole('combobox').fill('gallery raid')
  await expect(label.locator('mark')).toHaveText(['gallery', 'raid'])
  const after = await textGeometry(label)
  expect(after.height).toBe(before.height)
  expect(after.width).toBeCloseTo(before.width, 0)
  expect(after.spaces).toHaveLength(before.spaces.length)
  after.spaces.forEach((width, index) => expect(width).toBeCloseTo(before.spaces[index], 0))
})

test('the name keeps its space and the note follows the actual Pack column', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route('**/v1/items?*', (route) => {
    const query = new URL(route.request().url()).searchParams.get('q')
    return route.fulfill({
      json:
        query === 'ring wisdom'
          ? ring
          : query === 'amaras'
            ? byName
            : query === 'feywild'
              ? pack
              : initial,
    })
  })
  await page.goto('/resources/items')
  const search = page.getByRole('searchbox', { name: 'Search items', exact: true })
  const list = page.getByRole('table', { name: 'items list', exact: true })
  const name = list.getByText(byName.items[0].name, { exact: true })
  await expect(name).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const before = await textGeometry(name)
  await search.fill('ring wisdom')
  await expect(list.locator('.resources-item-reasons mark')).toHaveCount(ring.total)
  expect(await textGeometry(name)).toEqual(before)
  await search.fill('amaras')
  await expect(name.locator('mark')).toHaveText(byName.items[0].name.split(' ')[0])
  await expect(list.locator('.resources-item-reasons')).toHaveCount(0)
  await search.fill('feywild')
  await expect(list.getByText(pack.items[0].name, { exact: true })).toBeVisible()
  await expect(list.getByRole('columnheader', { name: 'Pack', exact: true })).toBeVisible()
  await expect(list.locator('mark')).toHaveText(/feywild/i)
  await expect(list.locator('.resources-item-reasons')).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 850 })
  await expect(list.getByRole('columnheader', { name: 'Pack', exact: true })).toHaveCount(0)
  await expect(list.locator('.resources-item-reasons')).toHaveText(
    pack.items[0].matched.reasons[0].text,
  )
  await expect(list.locator('.resources-item-reasons')).toHaveCSS('text-overflow', 'ellipsis')
})
