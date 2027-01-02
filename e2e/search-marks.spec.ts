import blacksmiths from '../src/features/resources/queries/fixtures/search-blacksmiths.json' with { type: 'json' }
import graveyard from '../src/features/resources/queries/fixtures/search-graveyard.json' with { type: 'json' }
import ceremoniously from '../src/features/resources/queries/fixtures/search-ceremoniously.json' with { type: 'json' }
import knuckle from '../src/features/resources/queries/fixtures/search-knuckle.json' with { type: 'json' }
import multilineDetails from '../src/features/resources/queries/fixtures/search-multiline-details.json' with { type: 'json' }
import diplomacy from '../src/features/resources/queries/fixtures/data-build-search-diplomacy-notes.json' with { type: 'json' }
import seasons from '../src/features/resources/queries/fixtures/data-build-search-seasons-summary.json' with { type: 'json' }
import { ALL_APPEARANCES, chooseAppearance, contrastRatio, tokenColor } from './appearance'
import { expectWholeRowRing } from './scrolledRowRing'
import linked from '../src/features/resources/queries/fixtures/data-build-search-linked.json' with { type: 'json' }
import details from '../src/features/resources/queries/fixtures/data-build-search-details.json' with { type: 'json' }
import blue from '../src/features/resources/queries/fixtures/augments-picker-blue-wisdom.json' with { type: 'json' }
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
        query === 'seasons wisdom'
          ? seasons
          : query === 'ring wisdom'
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
  const note = list.locator('.resources-item-reason-source')
  await expect(note).toHaveCSS('text-overflow', 'ellipsis')
  expect(await note.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  await page.setViewportSize({ width: 375, height: 850 })
  await search.fill('seasons wisdom')
  const suffix = list.locator('.resources-item-reason-names mark')
  await expect(suffix).toHaveText('Wisdom')
  await expect(list.locator('.resources-item-reasons')).toHaveText(
    'set Seasons of the Feywild: Wisdom',
  )
  await expect(suffix).toBeVisible()
  await expect(suffix).toBeInViewport({ ratio: 1 })
  expect(await note.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  const itemName = list.locator('.resources-item-name')
  expect(await itemName.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

for (const width of [1440, 1211, 375]) {
  test(`multiline notes keep the name and its click target in place at ${width}px`, async ({
    page,
  }) => {
    const searches = new Map(Object.entries({ blacksmiths, graveyard, ceremoniously, knuckle }))
    await page.setViewportSize({ width, height: 900 })
    for (const item of multilineDetails.items) {
      await page.route(`**/v1/items/${item.slug}`, (route) => route.fulfill({ json: item }))
    }
    await page.route('**/v1/items?*', (route) => {
      const params = new URL(route.request().url()).searchParams
      if (params.get('view') === 'full') {
        const items = multilineDetails.items.filter((item) =>
          params.getAll('slug').includes(item.slug),
        )
        return route.fulfill({ json: { ...multilineDetails, items, total: items.length } })
      }
      return route.fulfill({ json: searches.get(params.get('q') ?? '') ?? initial })
    })
    await page.goto('/resources/items')
    const input = page.getByRole('searchbox', { name: 'Search items', exact: true })
    await expect(input).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (const [query, result] of searches) {
      const item = result.items[0]
      expect(item.matched.reasons[0].text).toContain('\n')
      await input.fill(query)
      const row = page
        .getByRole('table', { name: 'items list', exact: true })
        .locator(`[data-row-key="${item.slug}"]`)
      await expect(row.locator('.resources-item-reasons mark')).toHaveText(new RegExp(query, 'i'))
      const { plain, withNote } = await row.evaluate((element) => {
        const name = element.querySelector('.resources-item-name')!
        const note = element.querySelector<HTMLElement>('.resources-item-reasons')!
        const bounds = (): number[] => {
          const { x, y, width, height } = name.getBoundingClientRect()
          return [x, y, width, height, element.getBoundingClientRect().height]
        }
        const withNote = bounds()
        note.style.display = 'none'
        const plain = bounds()
        note.style.removeProperty('display')
        return { plain, withNote }
      })
      expect(withNote, item.name).toEqual(plain)
      await page.mouse.click(plain[0] + plain[2] / 2, plain[1] + plain[3] / 2)
      await expect(page.locator('.detail-card--pane .detail-card__name')).toHaveText(item.name)
      const back = page.getByRole('button', { name: 'Back to items', exact: true })
      if (await back.isVisible()) await back.click()
    }
  })
}

test('note space goes to marked names first without moving the baseline or changing row height', async ({
  page,
}) => {
  await page.route('**/v1/items?*', (route) =>
    route.fulfill({
      json:
        new URL(route.request().url()).searchParams.get('q') === 'diplomacy' ? diplomacy : initial,
    }),
  )
  await page.goto('/resources/items')
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).fill('diplomacy')
  const summaries = page.locator('.resources-item-summary')
  await expect(summaries.locator('.resources-item-reasons mark')).toHaveCount(diplomacy.total)
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1440, 1211, 900, 375]) {
    await page.setViewportSize({ width, height: 900 })
    const list = page.getByRole('table', { name: 'items list', exact: true })
    await expect(list.getByRole('columnheader', { name: 'Pack', exact: true })).toHaveCount(
      width < 600 ? 0 : 1,
    )
    const rows = await summaries.evaluateAll((elements) =>
      elements.map((summary) => {
        const row = summary.closest('.ledger-row')!
        const name = summary.querySelector('.resources-item-name')!
        const note = summary.querySelector<HTMLElement>('.resources-item-reasons')!
        const source = note.querySelector('.resources-item-reason-source')!
        const suffix = note.querySelector('.resources-item-reason-names')
        function textBounds(element: Element): {
          baseline: number
          textWidth: number
          width: number
        } {
          const probe = document.createElement('span')
          probe.style.display = 'inline-block'
          element.append(probe)
          const baseline = probe.getBoundingClientRect().bottom
          probe.remove()
          const range = document.createRange()
          range.selectNodeContents(element)
          return {
            baseline,
            textWidth: range.getBoundingClientRect().width,
            width: element.getBoundingClientRect().width,
          }
        }
        const height = row.getBoundingClientRect().height
        const title = textBounds(name)
        const label = textBounds(source)
        const names = suffix && textBounds(suffix)
        const room = summary.getBoundingClientRect().right - name.getBoundingClientRect().right
        const gap = source.getBoundingClientRect().left - name.getBoundingClientRect().right
        const firstReason = note.querySelector('.resources-item-reason')!
        const part = firstReason.lastElementChild!
        const edge = Math.min(
          part.getBoundingClientRect().right,
          note.getBoundingClientRect().right,
        )
        const range = document.createRange()
        range.selectNodeContents(part)
        let doesFit = range.getBoundingClientRect().right <= edge + 0.5
        const mark = part.querySelector('mark:last-of-type')
        if (!doesFit && !part.classList.contains('resources-item-reason-names') && mark) {
          const markRight = mark.getBoundingClientRect().right
          const ellipsis = document.createElement('span')
          ellipsis.textContent = '…'
          part.append(ellipsis)
          const ellipsisWidth = ellipsis.getBoundingClientRect().width
          ellipsis.remove()
          doesFit = markRight + ellipsisWidth <= edge
        }
        note.style.display = 'none'
        const plainHeight = row.getBoundingClientRect().height
        const plainWidth = name.getBoundingClientRect().width
        note.style.removeProperty('display')
        return {
          doesFit,
          name: name.textContent,
          height,
          plainHeight,
          plainWidth,
          title,
          label,
          names,
          room,
          gap,
        }
      }),
    )
    await expect
      .poll(() =>
        summaries
          .locator('.resources-item-reasons')
          .evaluateAll((notes) =>
            notes.map((note) => getComputedStyle(note).visibility === 'visible'),
          ),
      )
      .toEqual(rows.map((row) => row.doesFit))
    for (const { name, height, plainHeight, plainWidth, title, label, names, room, gap } of rows) {
      const check = expect.configure({ soft: true, message: `${width}px ${name}` })
      check(gap).toBeGreaterThan(0)
      check(height).toBe(plainHeight)
      check(title.width).toBe(plainWidth)
      check(label.baseline).toBe(title.baseline)
      if (label.width < label.textWidth - 0.5) check(gap).toBeCloseTo(4, 0)
      if (names) {
        check(names.baseline).toBe(title.baseline)
        check(names.width).toBeGreaterThanOrEqual(Math.min(names.textWidth, room - gap) - 0.5)
        if (names.width < names.textWidth - 0.5) check(label.width).toBe(0)
      }
      check(label.width).toBeGreaterThanOrEqual(
        Math.min(label.textWidth, room - gap - (names?.textWidth ?? 0)) - 0.5,
      )
    }
  }
})

test('a search note hides when its marked word fits but the ellipsis after it does not', async ({
  page,
}) => {
  const item = diplomacy.items.find((row) => row.name === "Cardinal's Gloves")!
  await page.route('**/v1/items?*', (route) =>
    route.fulfill({
      json:
        new URL(route.request().url()).searchParams.get('q') === 'diplomacy'
          ? { ...diplomacy, items: [item], total: 1 }
          : initial,
    }),
  )
  await page.goto('/resources/items')
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).fill('diplomacy')
  const summary = page.locator('.resources-item-summary')
  const note = summary.locator('.resources-item-reasons')
  await expect(note.locator('mark')).toHaveCount(1)
  await page.evaluate(() => document.fonts.ready)

  function endRowPastMark(
    ellipsisShare: number,
  ): Promise<{ ellipsisWidth: number; roomPastMark: number; clippedWidth: number }> {
    return summary.evaluate((element, share) => {
      const row = element as HTMLElement
      const name = row.querySelector('.resources-item-name')!
      const note = row.querySelector('.resources-item-reasons')!
      const source = row.querySelector('.resources-item-reason-source')!
      const mark = source.querySelector('mark')!
      const probe = document.createElement('span')
      probe.textContent = '…'
      source.append(probe)
      const ellipsisWidth = probe.getBoundingClientRect().width
      probe.remove()
      row.style.width = `${name.getBoundingClientRect().width + ellipsisWidth}px`
      const end = mark.getBoundingClientRect().right + ellipsisWidth * share
      row.style.width = `${end - row.getBoundingClientRect().left}px`
      const edge = Math.min(
        source.getBoundingClientRect().right,
        note.getBoundingClientRect().right,
      )
      const range = document.createRange()
      range.selectNodeContents(source)
      return {
        ellipsisWidth,
        roomPastMark: edge - mark.getBoundingClientRect().right,
        clippedWidth: range.getBoundingClientRect().right - edge,
      }
    }, ellipsisShare)
  }

  async function expectShownWithRoomForEllipsis(): Promise<void> {
    const room = await endRowPastMark(1.15)
    expect(room.roomPastMark).toBeGreaterThan(room.ellipsisWidth + 0.5)
    expect(room.clippedWidth).toBeGreaterThan(1)
    await expect(note).toHaveCSS('visibility', 'visible')
  }

  await expectShownWithRoomForEllipsis()
  const gap = await endRowPastMark(0.5)
  expect(gap.roomPastMark).toBeGreaterThan(1)
  expect(gap.roomPastMark).toBeLessThan(gap.ellipsisWidth - 1)
  expect(gap.clippedWidth).toBeGreaterThan(1)
  await expect(note).toHaveCSS('visibility', 'hidden')
  await expectShownWithRoomForEllipsis()
})

async function expectReadableMarks(container: Locator): Promise<void> {
  const marks = container.locator('mark')
  await expect(marks.first()).toBeVisible()
  const body = await tokenColor(container.page(), '--text-body')
  const colors = await marks.evaluateAll((elements) => {
    const context = document.createElement('canvas').getContext('2d')!
    function rgba(color: string): number[] {
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
      return [...context.getImageData(0, 0, 1, 1).data]
    }
    return elements.map((element) => {
      const { color, backgroundColor } = getComputedStyle(element)
      return { color, foreground: rgba(color), background: rgba(backgroundColor) }
    })
  })
  for (const { color, foreground, background } of colors) {
    expect(color).toBe(body)
    expect(background[3]).toBe(255)
    expect(contrastRatio(background, foreground)).toBeGreaterThanOrEqual(4.5)
  }
}

for (const appearance of ALL_APPEARANCES) {
  test(`search marks stay readable in ${appearance.theme} ${appearance.accent}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.route('**/v1/items?*', (route) => {
      const params = new URL(route.request().url()).searchParams
      if (params.get('view') === 'full') {
        const items = details.items.filter((row) => params.getAll('slug').includes(row.slug))
        return route.fulfill({ json: { ...details, items, total: items.length } })
      }
      return route.fulfill({ json: params.has('q') ? linked : initial })
    })
    await page.route('**/v1/augments?*', (route) => route.fulfill({ json: blue }))
    await page.goto('/resources/items')
    await chooseAppearance(page, appearance)
    const item = linked.items[0]
    await page
      .getByRole('searchbox', { name: 'Search items', exact: true })
      .fill('ring wisdom graveyard')
    const table = page.getByRole('table', { name: 'items list', exact: true })
    await expectReadableMarks(table.locator('.resources-item-reasons'))
    await expectReadableMarks(table)
    const name = table.getByText(item.name, { exact: true })
    await name.hover()
    const hover = page.locator('.hover-card[data-kind="item"]')
    await expectReadableMarks(hover.locator('.resources-item-source-title .resources-hover-anchor'))
    await expectReadableMarks(hover)
    await expectReadableMarks(table.locator('.ledger-row:hover'))
    await name.click()
    const pane = page.locator('.detail-card--pane')
    await expectReadableMarks(table.locator('.ledger-row--selected'))
    await expectReadableMarks(pane.locator('.resources-item-source-title .resources-hover-anchor'))
    await expectReadableMarks(pane)
    const socket = item.matched.search.augment_sockets[0]
    await pane.locator(`[data-row-key="socket-${socket.sort_order}"]`).click()
    const picker = page.locator('.resources-socket-picker')
    await expectReadableMarks(picker)
    await expect(picker.getByRole('searchbox')).toBeFocused()
    await page.keyboard.press('Tab')
    const choice = picker.locator('.resources-socket-choice').first()
    await expect(choice).toBeFocused()
    await expectWholeRowRing(choice, '.resources-socket-options')
  })
}
