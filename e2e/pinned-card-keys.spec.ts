import { listedItem, pinnedItemFixtures } from './itemFixtures'
import { expect, test, type Locator, type Page } from '@playwright/test'
import capturedRing from '../src/features/resources/queries/fixtures/item-adversion.json' with { type: 'json' }

async function hoverItem(page: Page): Promise<{ row: Locator; card: Locator }> {
  const items = [capturedRing, ...pinnedItemFixtures]
  await page.route('**/v1/items?*', (route) =>
    route.fulfill({
      json: { total: items.length, limit: 200, offset: 0, items: items.map(listedItem) },
    }),
  )
  for (const item of items)
    await page.route(`**/v1/items/${item.slug}`, (route) => route.fulfill({ json: item }))
  await page.goto('/resources/items')
  const row = page.locator(`[data-row-key="${capturedRing.slug}"]`)
  await row.hover({ position: { x: 16, y: 12 } })
  const card = page.locator('.hover-card[data-kind="item"]')
  await expect(card.locator('.detail-card__name')).toHaveText(capturedRing.name)
  return { row, card }
}

async function pinItem(page: Page): Promise<{ row: Locator; card: Locator }> {
  const item = await hoverItem(page)
  await page.keyboard.press('Alt')
  await expect(item.card).toBeFocused()
  return item
}

test('W opens the item in the compare window on every pin', async ({ page }) => {
  await page.addInitScript(() => {
    window.open = (url, name) => {
      document.body.dataset.wiki = JSON.stringify([url, name])
      return null
    }
  })
  const { row, card } = await pinItem(page)
  const body = page.locator('body')
  for (let cycle = 0; cycle < 3; cycle++) {
    if (cycle > 0) await page.keyboard.press('Alt')
    await expect(card).toBeFocused()
    await page.keyboard.press('w')
    await expect(body).toHaveAttribute(
      'data-wiki',
      JSON.stringify([capturedRing.wiki_url, 'ddowiki-compare']),
    )
    await body.evaluate((element) => element.removeAttribute('data-wiki'))
    await page.keyboard.press('Alt')
    await expect(row).not.toHaveAttribute('data-hover-card-pinned')
    await expect(card.getByText(/^(Alt|Option) to pin$/)).toBeVisible()
    await page.keyboard.press('w')
    await expect(body).not.toHaveAttribute('data-wiki')
  }
})

for (const width of [1280, 375]) {
  test(`the full Option hint clears the kicker without shifting the item at ${width}px`, async ({
    page,
  }) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' }),
    )
    await page.setViewportSize({ width, height: 800 })
    const { card } = await hoverItem(page)
    const hint = card.locator('.hover-card__pin-status')
    await expect(hint).toHaveText('Option to pin')
    await page.evaluate(() => document.fonts.ready)
    const contents = (): Promise<number[][]> =>
      card.locator('.hover-card__content, .hover-card__content *').evaluateAll((elements) =>
        elements.map((element) => {
          const { x, y, width, height } = element.getBoundingClientRect()
          return [x, y, width, height]
        }),
      )
    const before = await contents()
    await page.keyboard.press('Alt')
    await expect(hint).toHaveText('W wiki, Option unpin, Esc close')
    expect(await contents()).toEqual(before)
    const kicker = await card.locator('.detail-card__kicker-row .section-label').boundingBox()
    const keys = await hint.boundingBox()
    if (!kicker || !keys) throw new Error('Missing kicker or keys')
    const reserved = await card
      .locator('.detail-card__kicker-row')
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).paddingRight))
    expect(keys.width).toBeLessThanOrEqual(reserved)
    expect(kicker.x + kicker.width).toBeLessThan(keys.x)
    expect(keys.x + keys.width).toBeLessThan(width)
    expect(keys.height).toBeLessThan(kicker.height * 2)
  })
}

for (const pointer of ['anchor', 'card', 'neither']) {
  test(`unpin keeps the item until the pointer leaves when over ${pointer}`, async ({ page }) => {
    const { row, card } = await pinItem(page)
    const position = await card.boundingBox()
    if (!position) throw new Error('Missing item card')
    if (pointer === 'card') {
      const overRow = await card.evaluate((element) => {
        const bounds = element.getBoundingClientRect()
        for (const row of document.querySelectorAll('.ledger-row')) {
          if (element.contains(row)) continue
          const rect = row.getBoundingClientRect()
          const x = bounds.left + 5
          const y = rect.top + rect.height / 2
          if (x > rect.left && x < rect.right && y > bounds.top + 5 && y < bounds.bottom - 5)
            return { x, y }
        }
        throw new Error('No row underneath the card')
      })
      await page.mouse.move(overRow.x, overRow.y)
      expect(await card.evaluate((element) => element.matches(':hover'))).toBe(true)
    } else if (pointer === 'neither') await page.mouse.move(1, 1)
    await page.keyboard.press('Alt')
    await expect(card.getByText(/^(Alt|Option) to pin$/)).toBeVisible()
    await expect(row).not.toHaveAttribute('data-hover-card-pinned')
    expect(await card.boundingBox()).toEqual(position)
    if (pointer === 'card') {
      expect(await card.evaluate((element) => element.matches(':hover'))).toBe(true)
      await page.mouse.move(position.x + 6, position.y + 10)
    } else if (pointer === 'anchor') await row.hover({ position: { x: 18, y: 12 } })
    await expect(card.locator('.detail-card__name')).toHaveText(capturedRing.name)
    await page.mouse.move(3, 3)
    await expect(card).toHaveCount(0)
  })
}

async function releaseOnCardAfterFocusReturns(
  page: Page,
  opening: 'hover' | 'keyboard',
): Promise<Locator> {
  const { row, card } = await pinItem(page)
  await page.keyboard.press('Alt')
  await expect(row).toBeFocused()
  await expect(card.getByText(/^(Alt|Option) to pin$/)).toBeVisible()
  await page.mouse.move(1, 1)
  await expect(card).toHaveCount(0)
  await expect(row).toBeFocused()

  if (opening === 'hover') {
    await row.hover({ position: { x: 16, y: 12 } })
    await expect(card.locator('.detail-card__name')).toHaveText(capturedRing.name)
  }
  await page.keyboard.press('Alt')
  await expect(card).toBeFocused()
  await card.hover({ position: { x: 6, y: 6 } })
  await page.keyboard.press('Alt')
  await expect(row).toBeFocused()
  await expect(card.getByText(/^(Alt|Option) to pin$/)).toBeVisible()
  return card
}

for (const opening of ['hover', 'keyboard'] as const) {
  test(`leaving a released card closes it after ${opening} reopens it on a focused row`, async ({
    page,
  }) => {
    const card = await releaseOnCardAfterFocusReturns(page, opening)
    await card.hover({ position: { x: 8, y: 8 } })
    await expect(card.locator('.detail-card__name')).toHaveText(capturedRing.name)
    await page.mouse.move(3, 3)
    await expect(card).toHaveCount(0)
  })
}

for (const opening of ['hover', 'keyboard'] as const) {
  test(`More details receives the first press in a released ${opening} card`, async ({ page }) => {
    const card = await releaseOnCardAfterFocusReturns(page, opening)
    const more = card.getByRole('button', { name: 'More details', exact: true })
    await expect(more).toHaveAttribute('aria-expanded', 'false')
    await more.click()
    await expect(card.locator('.detail-extras__entry')).toContainText([capturedRing.material])
    await page.getByRole('columnheader').first().focus()
    await expect(card).toHaveCount(0)
  })
}

test('plain text receives a press in a released card without closing it', async ({ page }) => {
  const card = await releaseOnCardAfterFocusReturns(page, 'hover')
  const title = card.locator('.detail-card__name')
  await title.evaluate((element) => {
    element.addEventListener('click', () => element.setAttribute('data-clicked', ''))
  })
  await title.click()
  await expect(title).toHaveAttribute('data-clicked', '')
  await expect(card.getByText(/^(Alt|Option) to pin$/)).toBeVisible()
  await page.mouse.move(3, 3)
  await expect(card).toHaveCount(0)
})

test('an enchantment name receives the first press in a released card', async ({ page }) => {
  const card = await releaseOnCardAfterFocusReturns(page, 'hover')
  const name = card.locator('.resources-effect-ledger .resources-hover-anchor').first()
  const child = page.locator('.hover-card[data-kind="enchantment"]')
  await name.hover()
  await expect(child).toBeVisible()
  await name.click()
  await expect(child).toHaveCount(0)
  await expect(card).toBeVisible()
  await name.click()
  await expect(child).toBeVisible()
})

test('the source wiki link receives the first press in a released card', async ({ page }) => {
  await page.addInitScript(() => {
    window.open = (url) => {
      document.body.dataset.sourcePage = String(url)
      return null
    }
  })
  const card = await releaseOnCardAfterFocusReturns(page, 'hover')
  const link = card.getByRole('link', { name: 'Open Mad Tea Party on DDO Wiki', exact: true })
  await expect(link).toHaveAttribute('href', capturedRing.sources[0].wiki_url)
  await link.click()
  await expect(page.locator('body')).toHaveAttribute(
    'data-source-page',
    capturedRing.sources[0].wiki_url,
  )
  await expect(card).toBeVisible()
})

test('leaving a released item also closes a pinned enchantment inside it', async ({ page }) => {
  const card = await releaseOnCardAfterFocusReturns(page, 'hover')
  await card.locator('.resources-effect-ledger .resources-hover-anchor').first().hover()
  const child = page.locator('.hover-card[data-kind="enchantment"]')
  await expect(child).toBeVisible()
  await page.keyboard.press('Alt')
  await expect(child).toBeFocused()
  await expect(card).toBeVisible()
  const bounds = await child.boundingBox()
  if (!bounds) throw new Error('Missing enchantment card')
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, { steps: 12 })
  await expect(child).toBeFocused()
  expect(await child.evaluate((element) => element.matches(':hover'))).toBe(true)
  await expect(card).toBeVisible()
  await page.mouse.move(3, 3)
  await expect(card).toHaveCount(0)
  await expect(child).toHaveCount(0)
})

test('leaving the window directly from a released card closes it', async ({ page }) => {
  const card = await releaseOnCardAfterFocusReturns(page, 'hover')
  await page.mouse.move(-1, -1)
  await expect(card).toHaveCount(0)
})

test('a layout change under a still pointer keeps the released card in place', async ({ page }) => {
  const { card, row } = await pinItem(page)
  await page.keyboard.press('Alt')
  await expect(card.getByText(/^(Alt|Option) to pin$/)).toBeVisible()
  const position = await card.boundingBox()
  await row.evaluate((element) => {
    element.style.visibility = 'hidden'
  })
  await expect(row).toBeHidden()
  await expect.poll(() => row.evaluate((element) => element.matches(':hover'))).toBe(false)
  await expect(card.locator('.detail-card__name')).toHaveText(capturedRing.name)
  expect(await card.boundingBox()).toEqual(position)
  await page.mouse.move(1, 1)
  await expect(card).toHaveCount(0)
})
