import ringFull from '../src/features/resources/queries/fixtures/data-build-search-details.json' with { type: 'json' }
import ring from '../src/features/resources/queries/fixtures/data-build-search-ring.json' with { type: 'json' }
import base from '../src/features/resources/queries/fixtures/data-build-search-base.json' with { type: 'json' }
import blue from '../src/features/resources/queries/fixtures/augments-picker-blue.json' with { type: 'json' }
import defense from '../src/features/resources/queries/fixtures/augments-picker-blue-defense.json' with { type: 'json' }
import { expect, test } from '@playwright/test'
import effectsNamedConstitution from '../src/features/resources/queries/fixtures/effects-page-constitution.json' with { type: 'json' }
import collectiveDetail from '../src/features/resources/queries/fixtures/item-legendary-collective-sight.json' with { type: 'json' }
import collectiveWithoutCrafting from '../src/features/resources/queries/fixtures/items-match-collective-sight-no-crafting.json' with { type: 'json' }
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
  const answerItemList = (query: URLSearchParams): object => {
    if (query.get('view') === 'full') return { ...collective, items: [collectiveDetail] }
    if (!query.has('bonus')) return { ...collective, items: [{ ...captured, matched: null }] }
    return query.get('include_crafting') === 'true' ? collective : collectiveWithoutCrafting
  }
  await page.route('**/v1/items?*', (route) =>
    route.fulfill({ json: answerItemList(new URL(route.request().url()).searchParams) }),
  )
  await page.route('**/v1/effects?*', (route) => route.fulfill({ json: effectsNamedConstitution }))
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
    await expect(row.locator('mark')).toHaveText('Constitution')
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
  await expect(pane.locator('.resources-effect-ledger .ledger-row:has(mark)')).toHaveCount(0)
  await expect(list.getByText(captured.name, { exact: true })).toHaveCount(0)
})

test('search follows the row into hover, selection and replacement, with independent picker and direct links', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const requests: string[] = []
  await page.route('**/v1/items?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    const slugs = params.getAll('slug')
    if (params.get('view') === 'full') {
      const items = ringFull.items.filter((row) => slugs.includes(row.slug))
      return route.fulfill({ json: { ...ringFull, items, total: items.length } })
    }
    if (slugs.length) requests.push(params.toString())
    return route.fulfill({ json: params.has('q') ? ring : base })
  })
  const queries: (string | null)[] = []
  await page.route('**/v1/augments?*', (route) => {
    const query = new URL(route.request().url()).searchParams.get('q')
    queries.push(query)
    return route.fulfill({ json: query ? defense : blue })
  })
  await page.goto('/resources/items')
  const search = page.getByRole('searchbox', { name: 'Search items', exact: true })
  await search.fill('ring wisdom')
  const table = page.getByRole('table', { name: 'items list', exact: true })
  await expect(table.locator('.resources-item-reasons mark')).toHaveCount(2)
  const pane = page.locator('.detail-card--pane')
  for (const item of ring.items) {
    const row = table.getByText(item.name, { exact: true })
    await row.hover()
    const hover = page.locator('.hover-card[data-kind="item"]')
    await expect(hover.locator('.resources-effect-name mark').first()).toBeVisible()
    const count = await hover.locator('.resources-effect-ledger .ledger-row:has(mark)').count()
    expect(count).toBeGreaterThan(0)
    await row.click()
    await expect(pane.locator('.detail-card__name')).toHaveText(item.name)
    await expect(pane.locator('.resources-effect-ledger .ledger-row:has(mark)')).toHaveCount(count)
  }
  expect(requests).toEqual([])
  const choiceItem = ring.items.find((item) => item.matched.search.augment_sockets.length)!
  await table.getByText(choiceItem.name, { exact: true }).click()
  const socket = choiceItem.matched.search.augment_sockets[0]
  const slot = pane.locator(`[data-row-key="socket-${socket.sort_order}"]`)
  await expect(slot).toContainText(socket.first.name)
  await slot.click()
  const picker = page.locator('.resources-socket-picker')
  await expect(picker.locator('mark').first()).toHaveText(/wisdom|ring/i)
  expect(queries).toEqual([null])
  await picker.getByRole('searchbox').fill('Defense')
  await expect(picker.locator('.resources-socket-choice')).toHaveCount(defense.augments.length)
  await expect(picker.locator('mark').first()).toHaveText(/defense/i)
  expect(queries).toEqual([null, 'Defense'])
  await page.keyboard.press('Escape')
  await expect(picker).toHaveCount(0)
  await search.clear()
  await expect(pane.locator('mark')).toHaveCount(0)
  await search.fill('ring wisdom')
  await expect(pane.locator('.resources-effect-name mark').first()).toBeVisible()
  await page.setViewportSize({ width: 390, height: 850 })
  await expect(table).toHaveCount(0)
  await expect(pane.locator('.resources-effect-name mark').first()).toBeVisible()
  await page.getByRole('button', { name: 'Back to items', exact: true }).click()
  await expect(search).toHaveValue('ring wisdom')
  await expect(table.locator('.resources-item-reasons mark')).toHaveCount(ring.total)
  await expect(table.locator('.resources-item-reasons mark').first()).toBeVisible()
  await page.setViewportSize({ width: 1440, height: 900 })
  const direct = ring.items.find((row) => row.slug !== choiceItem.slug)!
  await page.goto(`/resources/items/${direct.slug}`)
  await expect(search).toHaveValue('ring wisdom')
  await expect(pane.locator('.detail-card__name')).toHaveText(direct.name)
  await expect(pane.locator('mark')).toHaveCount(0)
})
