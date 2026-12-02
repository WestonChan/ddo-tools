import { expect, test } from '@playwright/test'

for (const width of [1440, 375]) {
  test(`a colour picker floats without moving its card and returns focus at ${width}px`, async ({
    page,
  }) => {
    const apiRequests: string[] = []
    await page.route('**/v1/**', async (route) => {
      apiRequests.push(route.request().url())
      await route.fulfill({ status: 500, body: 'Unexpected gallery API request' })
    })
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    const specimen = page
      .locator('.component-gallery__specimen')
      .filter({ has: page.getByRole('heading', { name: 'Filled socket choices', exact: true }) })
    const card = specimen.locator('.detail-card--pane')
    const row = card.locator('[data-row-key="socket-0"]')
    await row.scrollIntoViewIfNeeded()
    await page.evaluate(() => document.fonts.ready)
    await expect(card.locator('.resources-detail-actions')).toHaveCount(1)
    const before = await card
      .locator('.ledger-row, .resources-detail-actions')
      .evaluateAll((rows) =>
        rows.map((row) => ({
          key: row.getAttribute('data-row-key'),
          box: row.getBoundingClientRect().toJSON(),
        })),
      )
    await row.click()
    const picker = page.getByRole('group', { name: 'Blue choices', exact: true })
    await expect(picker.getByRole('searchbox')).toBeVisible()
    await expect(picker.locator('.resources-socket-choice').first()).toBeVisible()
    expect(
      await card.locator('.ledger-row, .resources-detail-actions').evaluateAll((rows) =>
        rows.map((row) => ({
          key: row.getAttribute('data-row-key'),
          box: row.getBoundingClientRect().toJSON(),
        })),
      ),
    ).toEqual(before)
    await picker.getByRole('searchbox').fill('Gem')
    await expect(picker.locator('.resources-socket-choice').first()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(picker).toHaveCount(0)
    await expect(row).toBeFocused()
    await specimen.locator('.detail-card--hover [data-row-key="socket-0"]').click()
    await expect(page.locator('.resources-socket-picker')).toHaveCount(0)
    expect(apiRequests).toEqual([])
  })
}
