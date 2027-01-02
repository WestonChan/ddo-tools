import { expect, test } from '@playwright/test'
import slots from '../src/features/resources/queries/fixtures/equipment-slots.json' with { type: 'json' }
import materials from '../src/features/resources/queries/fixtures/item-materials.json' with { type: 'json' }
import raids from '../src/features/resources/queries/fixtures/quests-page-raids.json' with { type: 'json' }
import bracers from '../src/features/resources/queries/fixtures/item-legendary-green-steel-bracers.json' with { type: 'json' }

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

test('the socket picker follows a partly clipped row and closes at the card edge', async ({
  page,
}) => {
  await page.goto(`/resources/items/${bracers.slug}`)
  const detail = page.getByRole('region', { name: 'Item details', exact: true })
  const row = detail.locator(`[data-row-key="socket-${bracers.crafting_slots[0].sort_order}"]`)
  await row.waitFor()
  await page.addStyleTag({ content: '.resources-detail { padding-block: 100vh; }' })
  await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await row.click()
  const picker = page.locator('.resources-socket-picker')
  await expect(picker.locator('.resources-socket-choice').first()).toBeVisible()

  const scrollport = detail.locator('.resources-detail-pane-body')
  const bottom = await scrollport.evaluate(
    (element) => element.getBoundingClientRect().top + element.clientTop + element.clientHeight,
  )
  await row.evaluate((element, bottom) => {
    element.closest('.resources-detail-pane-body')!.scrollTop +=
      Math.ceil(element.getBoundingClientRect().top - bottom) + 1
  }, bottom)
  await expect(row).toBeInViewport()
  await expect
    .poll(async () => {
      const anchor = (await row.boundingBox())!
      const menu = (await picker.boundingBox())!
      return { gap: menu.y - anchor.y - anchor.height, height: menu.height }
    })
    .toEqual({ gap: 4, height: 160 })

  await scrollport.evaluate((element) => element.scrollBy(0, -2))
  await expect(row).not.toBeInViewport()
  await expect(picker).toHaveCount(0)
  await expect(row).toBeFocused()
  await expect(row).not.toBeInViewport()
})

for (const scroller of ['outer container', 'page']) {
  test(`scrolling the range button out of the ${scroller} commits the draft without scrolling back`, async ({
    page,
  }) => {
    await page.route('**/v1/**', (route) =>
      route.fulfill({ json: { items: [], total: 0, limit: 200, offset: 0 } }),
    )
    await page.goto('/resources/items')
    const anchor = page.getByRole('button', { name: /^Minimum level/ })
    await anchor.waitFor()
    await page.addStyleTag({
      content: `
      body { min-height: 200vh; }
      .app-content { margin-top: 80px; }
      .resources-view { height: 150vh; }
      .resources-picker-inner { overflow: auto; }
      .resources-picker-inner::after { content: ''; flex: none; height: 150vh; }
    `,
    })
    await anchor.click()
    const minimum = page.getByRole('spinbutton', { name: 'Min ML', exact: true })
    await minimum.fill('20')
    await expect(minimum).toBeFocused()
    const menu = page.locator('.filter-range-menu')
    const height = (await menu.boundingBox())!.height
    expect(height).toBeLessThan(160)
    const scrollport = page.locator(scroller === 'page' ? 'html' : '.app-content')
    const edge = (await scrollport.boundingBox())!.y
    const button = (await anchor.boundingBox())!
    const distance = Math.ceil(button.y + button.height - edge)
    await scrollport.evaluate((element, distance) => (element.scrollTop += distance - 1), distance)
    await expect(anchor).toBeInViewport()
    await expect
      .poll(async () => (await menu.boundingBox())!.y)
      .toBeCloseTo(button.y + button.height - distance + 1 + 4, 1)
    expect((await menu.boundingBox())!.height).toBe(height)
    await scrollport.evaluate((element) => (element.scrollTop += 1))
    await expect(menu).toHaveCount(0)
    await expect(anchor).toHaveAccessibleName('Minimum level: ≥ 20')
    await expect(anchor).toBeFocused()
    await expect(anchor).not.toBeInViewport()
  })
}

for (const { label, width, height, side } of [
  { label: 'Material', width: 667, height: 285, side: 'above' },
  { label: 'Gear slot', width: 1280, height: 244, side: 'below' },
]) {
  test(`a short window fits the ${label} menu ${side} its button and leaves the last option reachable`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.route('**/v1/**', (route) =>
      route.fulfill({ json: { items: [], total: 0, limit: 200, offset: 0 } }),
    )
    await page.route(
      (url) => url.pathname === '/v1/item-materials',
      (route) => route.fulfill({ json: materials }),
    )
    await page.route(
      (url) => url.pathname === '/v1/equipment-slots',
      (route) => route.fulfill({ json: slots }),
    )
    await page.goto('/resources/items')
    const button = page.getByRole('button', { name: label, exact: true })
    await button.click()
    const menu = page.getByRole('group', { name: `${label} picker`, exact: true })
    const last = menu.getByRole('option').last()
    await expect(last).toBeVisible()
    const anchor = (await button.boundingBox())!
    const box = (await menu.boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(4)
    expect(box.y + box.height).toBeLessThanOrEqual(height - 4)
    expect(
      side === 'below' ? box.y - anchor.y - anchor.height : anchor.y - box.y - box.height,
    ).toBe(4)
    await expect(last).not.toBeInViewport()
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport({ ratio: 1 })
    await last.click()
    await expect(last).toHaveAttribute('aria-selected', 'true')
  })
}

for (const side of ['below', 'above']) {
  test(`a translated body models Safari’s shifted fixed box for a menu ${side} its button`, async ({
    page,
  }) => {
    await page.route('**/v1/**', (route) =>
      route.fulfill({ json: { items: [], total: 0, limit: 200, offset: 0 } }),
    )
    await page.goto('/resources/items')
    const anchor = page.getByRole('button', { name: /^Minimum level/ })
    await anchor.evaluate((button, side) => {
      document.body.style.transform = 'translate(25px, 32px)'
      Object.assign(button.style, {
        position: 'fixed',
        left: '50px',
        top: side === 'below' ? '200px' : '700px',
        zIndex: '10',
      })
    }, side)
    await anchor.click()
    const menu = page.locator('.filter-range-menu')
    await expect(menu).toBeVisible()
    const button = (await anchor.boundingBox())!
    const box = (await menu.boundingBox())!
    expect({
      left: box.x,
      gap: side === 'below' ? box.y - button.y - button.height : button.y - box.y - box.height,
    }).toEqual({ left: button.x, gap: 4 })
  })
}

test('a translated body models Safari’s shifted fixed box for a hover card beside a menu', async ({
  page,
}) => {
  const raid = raids.quests[0]
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route('**/v1/**', (route) =>
    route.fulfill({ json: { items: [], total: 0, limit: 200, offset: 0 } }),
  )
  await page.route(
    (url) => url.pathname === '/v1/quests',
    (route) => route.fulfill({ json: raids }),
  )
  await page.route(
    (url) => url.pathname === `/v1/quests/${raid.slug}`,
    (route) => route.fulfill({ json: { ...raid, items: [], augments: [] } }),
  )
  await page.goto('/resources/items')
  const button = page.getByRole('button', { name: 'Raid', exact: true })
  await button.evaluate((element) => {
    document.body.style.transform = 'translate(25px, 32px)'
    Object.assign(element.style, { position: 'fixed', left: '400px', top: '140px', zIndex: '10' })
  })
  await button.click()
  await page
    .getByRole('option', { name: raid.name, exact: true })
    .locator('[data-card-name]')
    .hover()
  const card = page.getByRole('dialog')
  await expect(card.getByRole('heading', { name: raid.name, exact: true })).toBeVisible()
  const menu = (await page.locator('.combobox-menu').boundingBox())!
  const box = (await card.boundingBox())!
  expect({ gap: box.x - menu.x - menu.width, top: box.y, width: box.width }).toEqual({
    gap: 8,
    top: menu.y,
    width: 420,
  })
})
