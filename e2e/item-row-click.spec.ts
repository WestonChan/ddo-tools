import { expect, test } from '@playwright/test'
import initial from '../src/features/resources/queries/fixtures/data-build-search-base.json' with { type: 'json' }
import byName from '../src/features/resources/queries/fixtures/data-build-search-name.json' with { type: 'json' }
import rings from '../src/features/resources/queries/fixtures/data-build-search-ring.json' with { type: 'json' }
import details from '../src/features/resources/queries/fixtures/data-build-search-details.json' with { type: 'json' }

test.use({
  launchOptions: async ({ browserName, launchOptions }, provideFixture) => {
    if (browserName !== 'chromium') return provideFixture(launchOptions)
    await provideFixture({
      ...launchOptions,
      args: [...(launchOptions.args ?? []), '--blink-settings=accessibilityAlwaysShowFocus=true'],
    })
  },
})

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  await page.route('**/v1/items?*', (route) => {
    const parameters = new URL(route.request().url()).searchParams
    if (parameters.get('view') === 'full') return route.fulfill({ json: details })
    const query = parameters.get('q')
    return route.fulfill({
      json: query === 'amaras' ? byName : query === 'ring wisdom' ? rings : initial,
    })
  })
  await page.goto('/resources/items')
})

for (const input of ['mouse', 'touch']) {
  test.describe(input, () => {
    test.use({ hasTouch: input === 'touch' })
    for (const shouldChangeSearch of [true, false]) {
      test(`a visible row opens when the selected row scrolls away ${shouldChangeSearch ? 'after changing the search' : 'in the same search'}`, async ({
        page,
      }) => {
        const search = page.getByRole('searchbox', { name: 'Search items', exact: true })
        const list = page.getByRole('table', { name: 'items list', exact: true })
        const selected = byName.items[0]
        const target = rings.items.find((item) => item.slug !== selected.slug)!
        const selectedRow = list.locator(`[data-row-key="${selected.slug}"]`)
        const targetRow = list.locator(`[data-row-key="${target.slug}"]`)
        const detailName = page.locator('.detail-card--pane .detail-card__name')
        await search.fill(shouldChangeSearch ? 'amaras' : 'ring wisdom')
        await expect(selectedRow.locator('mark').first()).toBeAttached()
        await selectedRow.click()
        await expect(detailName).toHaveText(selected.name)
        if (shouldChangeSearch) await search.fill('ring wisdom')
        await expect(targetRow.locator('mark').first()).toBeAttached()

        const body = list.locator('.ledger-body')
        const viewport = page.viewportSize()!
        const rowHeight = await targetRow.evaluate((row) => row.getBoundingClientRect().height)
        const bodyHeight = await body.evaluate((element) => element.clientHeight)
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height - bodyHeight + rowHeight,
        })
        await body.evaluate((element) => {
          element.scrollTop = element.scrollHeight
        })
        await expect(selectedRow).toHaveAttribute('aria-current', 'true')
        await expect(selectedRow).toHaveAttribute('tabindex', '-1')
        await expect(selectedRow).not.toBeInViewport()
        await expect(targetRow).toBeInViewport()
        await expect(targetRow).toHaveAttribute('tabindex', '0')

        const scrollTop = await body.evaluate((element) => element.scrollTop)
        if (input === 'touch') {
          await targetRow.tap()
        } else {
          await targetRow.hover()
          await page.mouse.down()
          expect.soft(await body.evaluate((element) => element.scrollTop)).toBe(scrollTop)
          await expect(targetRow).toBeFocused()
          await page.mouse.up()
        }
        await expect(detailName).toHaveText(target.name)
      })
    }
  })
}
