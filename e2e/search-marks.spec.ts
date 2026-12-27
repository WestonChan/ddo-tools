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
