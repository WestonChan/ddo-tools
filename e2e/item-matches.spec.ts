import gem from '../src/features/resources/queries/fixtures/data-build-search-facets.json' with { type: 'json' }
import gemFull from '../src/features/resources/queries/fixtures/data-build-search-card-abishai.json' with { type: 'json' }
import epic from '../src/features/resources/queries/fixtures/set-epic-might-of-the-abishai.json' with { type: 'json' }
import options from '../src/features/resources/queries/fixtures/random-facets-abishai.json' with { type: 'json' }
import legendary from '../src/features/resources/queries/fixtures/random-facets-level.json' with { type: 'json' }
import allOptions from '../src/features/resources/queries/fixtures/random-facets-all.json' with { type: 'json' }
import wisdom from '../src/features/resources/queries/fixtures/augments-picker-blue-wisdom.json' with { type: 'json' }
import ringFull from '../src/features/resources/queries/fixtures/data-build-search-details.json' with { type: 'json' }
import ring from '../src/features/resources/queries/fixtures/data-build-search-ring.json' with { type: 'json' }
import base from '../src/features/resources/queries/fixtures/data-build-search-base.json' with { type: 'json' }
import blue from '../src/features/resources/queries/fixtures/augments-picker-blue.json' with { type: 'json' }
import defense from '../src/features/resources/queries/fixtures/augments-picker-blue-defense.json' with { type: 'json' }
import { expect, test, type Locator, type Page } from '@playwright/test'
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
  await page.route(
    (url) => url.pathname === '/v1/effects' && !url.searchParams.has('view'),
    (route) => route.fulfill({ json: effectsNamedConstitution }),
  )
  await page.goto(`/resources/items/${captured.slug}`)
  const pane = page.locator('.resources-detail-pane')
  await expect(pane.getByRole('heading', { name: captured.name, exact: true })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).fill(captured.name)
  await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
  const filteredOptions = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname === '/v1/effects' && url.searchParams.get('q') === 'Constitution'
  })
  await page.getByRole('combobox', { name: 'Bonuses', exact: true }).fill('Constitution')
  await filteredOptions
  const constitution = page.getByRole('option', { name: /^Constitution\s+Stat/ })
  await constitution.locator('[data-card-name]').hover()
  await expect(page.getByRole('dialog')).toContainText('Constitution')
  await constitution.click()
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

function recordPickerQueries(page: Page, path: string): (string | null)[] {
  const queries: (string | null)[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === path) queries.push(url.searchParams.get('q'))
  })
  return queries
}

async function expectSelectedQuery(input: Locator, query: string): Promise<void> {
  await expect(input).toHaveValue(query)
  await expect(input).toBeFocused()
  expect(
    await input.evaluate((el: HTMLInputElement) =>
      el.value.slice(el.selectionStart!, el.selectionEnd!),
    ),
  ).toBe(query)
}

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
  const queries = recordPickerQueries(page, '/v1/augments')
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
  const input = picker.getByRole('searchbox')
  const choices = picker.locator('.resources-socket-choice')
  await expectSelectedQuery(input, socket.words.join(' '))
  await expect(choices).toHaveCount(wisdom.total)
  expect(wisdom.total).toBe(socket.count)
  expect(wisdom.augments[0].slug).toBe(socket.first.slug)
  await expect(choices.first().locator('.resources-choice-heading')).toHaveText(socket.first.name)
  expect(queries).toEqual(['wisdom'])
  await page.keyboard.type('30')
  await expect(input).toHaveValue('30')
  await expect(
    choices
      .filter({ hasText: 'Alluring Elocution' })
      .locator('.resources-socket-choice__details mark'),
  ).toHaveText('30')
  await input.fill('Defense')
  await expect(choices).toHaveCount(defense.augments.length)
  await expect(picker.locator('mark').first()).toHaveText(/defense/i)
  await input.clear()
  await expect(choices).toHaveCount(blue.augments.length)
  expect(queries).toEqual(['wisdom', '30', 'Defense', null])
  await page.keyboard.press('Escape')
  await expect(picker).toHaveCount(0)
  await slot.click()
  await expect(input).toHaveValue('wisdom')
  await expect(choices).toHaveCount(wisdom.total)
  await page.keyboard.press('Escape')
  await expect(picker).toHaveCount(0)
  await search.clear()
  await expect(pane.locator('mark')).toHaveCount(0)
  await search.fill('ring wisdom')
  await expect(pane.locator('.resources-effect-name mark').first()).toBeVisible()
  await page.setViewportSize({ width: 375, height: 850 })
  await expect(table).toHaveCount(0)
  await expect(pane.locator('.resources-effect-name mark').first()).toBeVisible()
  await page.getByRole('button', { name: 'Back to items', exact: true }).click()
  await expect(search).toHaveValue('ring wisdom')
  await expect(table.locator('.resources-item-reasons mark')).toHaveCount(ring.total)
  for (const item of ring.items) {
    const row = table.locator(`[data-row-key="${item.slug}"]`)
    await expect(row.locator('mark').filter({ hasText: /^Ring$/ })).toBeVisible()
    const note = row.locator('.resources-item-reasons')
    const hasRoom = await note.evaluate((element) => {
      const mark = element.querySelector('mark')!
      const source = mark.parentElement!
      const end = source.getBoundingClientRect().right
      const range = document.createRange()
      range.selectNodeContents(source)
      if (range.getBoundingClientRect().right <= end + 0.5) return true
      const probe = document.createElement('span')
      probe.textContent = '…'
      source.append(probe)
      const doesFit =
        mark.getBoundingClientRect().right + probe.getBoundingClientRect().width <= end
      probe.remove()
      return doesFit
    })
    await expect(note).toBeVisible({ visible: hasRoom })
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(table.locator('.resources-item-reasons mark:visible')).toHaveCount(ring.total)
  const direct = ring.items.find((row) => row.slug !== choiceItem.slug)!
  await page.goto(`/resources/items/${direct.slug}`)
  await expect(search).toHaveValue('ring wisdom')
  await expect(pane.locator('.detail-card__name')).toHaveText(direct.name)
  await expect(pane.locator('mark')).toHaveCount(0)
})

test('an old row keeps its own search when opened while a replacement page loads', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/v1/items?*', async (route) => {
    const params = new URL(route.request().url()).searchParams
    if (params.get('view') === 'full') return route.fulfill({ json: ringFull })
    if (params.get('q') === 'sword') {
      if (!params.has('slug')) {
        await pending
      }
      return route.fulfill({ json: { ...ring, items: [], total: 0 } })
    }
    return route.fulfill({ json: params.has('q') ? ring : base })
  })
  await page.goto('/resources/items')
  const search = page.getByRole('searchbox', { name: 'Search items', exact: true })
  await search.fill('ring wisdom')
  const list = page.getByRole('table', { name: 'items list', exact: true })
  await expect(list.locator('.resources-item-reasons mark')).toHaveCount(ring.total)
  const requested = page.waitForRequest(
    (request) => new URL(request.url()).searchParams.get('q') === 'sword',
  )
  await search.fill('sword')
  await requested
  await list.getByText('Chieftain', { exact: true }).click()
  const pane = page.locator('.detail-card--pane')
  await expect(pane.locator('.detail-card__name')).toHaveText('Chieftain')
  release()
  await expect(list.getByText('Chieftain', { exact: true })).toHaveCount(0)
  await expect(pane.locator('[data-row-key^="effect-"] mark')).toHaveText(['Wisdom', 'Wisdom'])
  await search.clear()
  await expect(pane.locator('mark')).toHaveCount(0)
})

test('a narrowed option picker marks levels and preserves a pick outside the search', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 850 })
  await page.route('**/v1/items?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    return route.fulfill({
      json: params.get('view') === 'full' ? gemFull : params.has('q') ? gem : base,
    })
  })
  await page.route('**/v1/sets/epic-might-of-the-abishai', (route) => route.fulfill({ json: epic }))
  const queries = recordPickerQueries(page, '/v1/random-effects')
  await page.goto('/resources/items')
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).fill('abishai facets')
  const list = page.getByRole('table', { name: 'items list', exact: true })
  await expect(list.locator('.resources-item-reasons mark')).toHaveText('Abishai')
  await list.locator('.resources-item-name').click()
  const pane = page.locator('.detail-card--pane')
  const slot = pane.locator('[data-row-key="socket-0"]')
  await slot.click()
  const picker = page.locator('.resources-socket-picker')
  const input = picker.getByRole('searchbox')
  const socket = gem.items[0].matched.search.random_effects[0]
  await expectSelectedQuery(input, socket.words.join(' '))
  const choices = picker.locator('.resources-socket-choice')
  await expect(choices).toHaveCount(socket.count)
  expect(options.random_effects[0].option_set.slug).toBe(socket.first.option_set_slug)
  expect(options.random_effects[0].position).toBe(socket.first.position)
  await expect(choices.first().locator('.resources-choice-heading')).toHaveText(socket.first.name)
  expect(queries).toEqual(['abishai'])
  await page.keyboard.press('ArrowDown')
  await expect(choices.first()).toBeFocused()
  await choices.filter({ hasText: epic.name }).click()
  await expect(picker).toHaveCount(0)
  await expect(slot.locator('mark')).toHaveText('Abishai')
  await expect(pane.locator(`[data-row-key="set-${epic.slug}"] mark`)).toHaveText('Abishai')
  await slot.click()
  await expectSelectedQuery(input, socket.words.join(' '))
  await page.keyboard.type('30')
  await expect(choices.locator('.resources-socket-choice__details mark')).toHaveCount(
    legendary.total,
  )
  await expect(choices).toHaveCount(legendary.total + 1)
  await expect(picker.locator('[aria-pressed=true] .resources-choice-heading')).toHaveText(
    epic.name,
  )
  await input.clear()
  await expect(choices).toHaveCount(allOptions.total)
  await expect(picker.locator('[aria-pressed=true] .resources-choice-heading')).toHaveText(
    epic.name,
  )
})
