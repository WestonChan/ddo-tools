import { expect, test } from '@playwright/test'
import collective from '../src/features/resources/queries/fixtures/items-match-collective-sight-crafting.json' with { type: 'json' }

test('crafting matches highlight the open item sockets and change the list result', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  const captured = collective.items[0]
  await page.goto(`/resources/items/${captured.slug}`)
  const pane = page.locator('.resources-detail-pane')
  await expect(pane.getByRole('heading', { name: captured.name, exact: true })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).fill(captured.name)
  await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
  await page.getByRole('combobox', { name: 'Bonuses', exact: true }).fill('Constitution')
  await page.getByRole('option', { name: /^Constitution\s+Stat/ }).click()
  await expect(
    page.getByRole('checkbox', { name: 'Include crafting options', exact: true }),
  ).toBeChecked()
  for (const socket of captured.matched.crafting_slots) {
    const row = pane.locator(`[data-row-key="socket-${socket.sort_order}"]`)
    await expect(row).toHaveClass(/ledger-row--highlighted/)
    await expect(row).toContainText(`can take ${socket.first.name}`)
  }
  const list = page.getByRole('table', { name: 'items list', exact: true })
  await expect(list.getByText(captured.name, { exact: true })).toBeVisible()
  const withoutCrafting = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return (
      url.pathname === '/v1/items' &&
      url.searchParams.has('bonus') &&
      !url.searchParams.has('include_crafting') &&
      url.searchParams.has('q')
    )
  })
  await page.getByRole('checkbox', { name: 'Include crafting options', exact: true }).uncheck()
  const emptyPage = (await (await withoutCrafting).json()) as { total: number }
  expect(emptyPage.total).toBe(0)
  await expect(pane.locator('.ledger-row--highlighted')).toHaveCount(0)
  await expect(list.getByText(captured.name, { exact: true })).toHaveCount(0)
})
