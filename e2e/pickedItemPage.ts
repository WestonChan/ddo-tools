import { expect, type Locator, type Page } from '@playwright/test'

export async function openItemWithPick(
  page: Page,
  {
    item,
    slotSortOrder,
    choiceName,
    choiceListFor,
  }: {
    item: { slug: string }
    slotSortOrder: number
    choiceName: string
    choiceListFor: (url: URL) => unknown
  },
): Promise<Locator> {
  await page.route('**/v1/**', async (route) => {
    const url = new URL(route.request().url())
    const response =
      url.pathname === `/v1/items/${item.slug}`
        ? item
        : url.pathname === '/v1/items'
          ? { items: [], total: 0, limit: 200, offset: 0 }
          : choiceListFor(url)
    expect(response, url.href).toBeDefined()
    await route.fulfill({ json: response })
  })
  await page.goto(`/resources/items/${item.slug}`)
  const detail = page.getByRole('region', { name: 'Item details', exact: true })
  await detail.locator(`[data-row-key="socket-${slotSortOrder}"]`).click()
  const picker = page.locator('.resources-socket-picker')
  await picker
    .locator('.resources-socket-choice')
    .filter({ has: page.getByText(choiceName, { exact: true }) })
    .click()
  await expect(picker).toHaveCount(0)
  await page.mouse.move(0, 0)
  await page.evaluate(() => document.fonts.ready)
  return detail
}
