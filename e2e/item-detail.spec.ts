import { listedItem, pinnedItemFixtures } from './itemFixtures'
import { recordConsoleErrors } from './consoleErrors'
import {
  auditDetailLines,
  auditDetailOverflow,
  everyLinedSection,
  linedSectionSelector,
} from './detailLineAudit'
import { expectWholeRowRing } from './scrolledRowRing'
import { openItemWithPick } from './pickedItemPage'
import { capturedAnswer } from '../src/test/capturedAnswer'
import { expect, test, type Locator, type Page } from '@playwright/test'
import capturedRing from '../src/features/resources/queries/fixtures/item-adversion.json' with { type: 'json' }
import capturedRunearm from '../src/features/resources/queries/fixtures/item-blight-inferno.json' with { type: 'json' }
import capturedArmor from '../src/features/resources/queries/fixtures/item-beholder-plate-armor.json' with { type: 'json' }
import capturedWeapon from '../src/features/resources/queries/fixtures/item-greatsword-of-the-fallen-age.json' with { type: 'json' }
import capturedShield from '../src/features/resources/queries/fixtures/item-tower-shield-of-the-fallen-age.json' with { type: 'json' }
import capturedNecklace from '../src/features/resources/queries/fixtures/item-stolen-necklace-level-25.json' with { type: 'json' }
import capturedSet from '../src/features/resources/queries/fixtures/set-adherent-of-the-mists-set-heroic.json' with { type: 'json' }
import charismaDetail from '../src/features/resources/queries/fixtures/effect-charisma.json' with { type: 'json' }
import capturedLegacyItem from '../src/features/resources/queries/fixtures/item-legendary-bracers-of-the-demons-consort.json' with { type: 'json' }
import capturedLegacySet from '../src/features/resources/queries/fixtures/set-the-legendary-deserts-starless-nights.json' with { type: 'json' }
import capturedDampened from '../src/features/resources/queries/fixtures/crafting-system-dampened.json' with { type: 'json' }
import capturedCacophonic from '../src/features/resources/queries/fixtures/item-cacophonic-verge.json' with { type: 'json' }
import capturedDampenedCacophonic from '../src/features/resources/queries/fixtures/item-dampened-cacophonic-verge.json' with { type: 'json' }

import capturedSunlight from '../src/features/resources/queries/fixtures/item-armor-of-sunlight.json' with { type: 'json' }
import capturedDinosaur from '../src/features/resources/queries/fixtures/item-dinosaur-bone-belt.json' with { type: 'json' }
import capturedRedArmor from '../src/features/resources/queries/fixtures/item-epic-red-dragonscale-armor.json' with { type: 'json' }
import capturedGreensteel from '../src/features/resources/queries/fixtures/item-legendary-green-steel-bastard-sword.json' with { type: 'json' }
import capturedTierOne from '../src/features/resources/queries/fixtures/augments-legendary-greensteel-tier-one.json' with { type: 'json' }
import capturedLongQuestGem from '../src/features/resources/queries/fixtures/item-gem-of-many-facets.json' with { type: 'json' }
import capturedShadowArmor from '../src/features/resources/queries/fixtures/item-flawless-shadow-dragonplate-armor.json' with { type: 'json' }
import capturedEtherealBracers from '../src/features/resources/queries/fixtures/item-epic-ethereal-bracers.json' with { type: 'json' }
import capturedRingMatches from '../src/features/resources/queries/fixtures/items-match-adversion-set-tier.json' with { type: 'json' }
import capturedDocent from '../src/features/resources/queries/fixtures/item-docent-of-shadow-level-8.json' with { type: 'json' }
import capturedFalseLife from '../src/features/resources/queries/fixtures/effect-false-life.json' with { type: 'json' }

async function openGalleryCards(page: Page, width: number): Promise<Locator> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/dev/components')
  const sections = page.locator(linedSectionSelector)
  await sections.first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  return sections
}

async function toggleEvery(controls: Locator): Promise<void> {
  await expect
    .poll(() =>
      controls.evaluateAll((elements) => {
        for (const element of elements) (element as HTMLElement).click()
        return elements.length
      }),
    )
    .toBe(0)
}

const foldedControlSelector =
  'button[aria-expanded="false"]:not(.resources-recipe-button), .ledger-row--collapsible[aria-expanded="false"]'

for (const width of [1440, 375]) {
  test(`every line of enchantment, source and cost text sits on the shared lines, folded and open, at ${width}px`, async ({
    page,
  }) => {
    const sections = await openGalleryCards(page, width)
    const everyLineIsPlaced = { linedSurfaces: everyLinedSection, issues: [] }
    expect(await sections.evaluateAll(auditDetailLines)).toEqual(everyLineIsPlaced)
    await toggleEvery(sections.locator('.detail-card__section-toggle[aria-expanded="true"]'))
    expect(await sections.evaluateAll(auditDetailLines)).toEqual(everyLineIsPlaced)
    await toggleEvery(sections.locator(foldedControlSelector))
    expect(await sections.evaluateAll(auditDetailLines)).toEqual(everyLineIsPlaced)
  })

  test.describe(`open choice lists at ${width}px`, () => {
    test.describe.configure({ mode: 'default' })
    let page: Page
    test.beforeAll(async ({ browser }) => {
      page = await browser.newPage()
      await openGalleryCards(page, width)
    })
    test.afterAll(async () => page.close())
    for (const { title, slots } of [
      {
        title: 'Picked choice matching Bonuses and Set',
        slots: [
          { key: 'socket-0', listPart: '[type="search"]' },
          { key: 'socket-1', listPart: '.resources-socket-choice mark' },
          { key: 'socket-3', listPart: '.resources-effect-line' },
        ],
      },
      {
        title: 'Every choice shape',
        slots: [
          { key: 'socket-0', listPart: '.resources-effect-line' },
          { key: 'socket-5', listPart: '.resources-effect-line' },
        ],
      },
    ]) {
      for (const { key, listPart } of slots) {
        test(`every line of an open choice list and its row sits on the shared lines in ${title} ${key}`, async () => {
          const picker = page.locator('.resources-socket-picker')
          const pane = page
            .locator('.component-gallery__specimen')
            .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
            .locator('.detail-card--pane')
          const enchantments = pane.locator(
            '.detail-card__section[data-section-key="enchantments"]',
          )
          const row = pane.locator(`[data-row-key="${key}"]`)
          await row.press('Enter')
          await expect(row).toHaveAttribute('aria-expanded', 'true')
          await expect(picker.locator('.resources-socket-choice').first()).toBeVisible()
          await expect(picker.locator(listPart).first()).toBeVisible()
          expect(await picker.evaluateAll(auditDetailLines)).toEqual({
            linedSurfaces: ['pane open list'],
            issues: [],
          })
          expect(await enchantments.evaluateAll(auditDetailLines)).toEqual({
            linedSurfaces: ['pane enchantments'],
            issues: [],
          })
          await page.keyboard.press('Escape')
          await expect(picker).toHaveCount(0)
        })
      }
    }
  })
}

for (const { stray, css, surface, width = 375 } of [
  {
    stray: 'a set type shifted without a value',
    width: 1440,
    css: '.detail-card--pane [data-row-key$="/set-0"] .resources-effect-type { position: relative; left: 6px }',
    surface: '"Set bonus" type starts at',
  },
  {
    stray: 'a type shifted by 6px',
    width: 1440,
    css: '.detail-card--pane [data-row-key$="/effect-1"] .resources-effect-type { position: relative; left: 6px }',
    surface: 'type starts at',
  },
  {
    stray: "a choice's line on the name line",
    css: '.detail-card--pane [data-row-key*="/effect-"] .ledger-start-gutter + .ledger-cell--primary { padding-left: 0 }',
    surface: 'starts at 48.00 instead of 62',
  },
  {
    stray: 'one row with its own indent',
    css: '.detail-card--pane [data-row-key="socket-0"] .ledger-cell--primary { padding-left: 46px }',
    surface: 'pane enchantments',
  },
  {
    stray: 'a hover card with its own name line',
    css: '.detail-card--hover .detail-card__body { --detail-name-start: 44px }',
    surface: 'hover sources',
  },
  {
    stray: 'ingredients on a second declaration',
    css: `:root { --ingredient-name-start: 52px }
      .cost-line-list--detail-lines { --detail-name-start: var(--ingredient-name-start) }`,
    surface: 'pane sources',
  },
  {
    stray: 'a bordered button short of the end line',
    css: '.detail-card--pane .resources-recipe-button { margin-right: 6px }',
    surface: 'pane cost-to-craft',
  },
  {
    stray: 'a gap as wide as a separator with no line in it',
    css: '.detail-card--pane .resources-item-source-rare { margin-left: 17px }',
    surface: 'pane sources',
  },
  {
    stray: 'a separator left at the end of a row',
    css: `.detail-card--pane .resources-item-source-details { width: 130px }
      .detail-card--pane .separated-facts__separator { white-space: pre-wrap }`,
    surface: 'pane sources: "|"',
  },
])
  test(`the shared line check reports ${stray}`, async ({ page }) => {
    const sections = await openGalleryCards(page, width)
    await toggleEvery(sections.locator(foldedControlSelector))
    await page.addStyleTag({ content: css })
    const { issues } = await sections.evaluateAll(auditDetailLines)
    expect(issues.filter((issue) => issue.includes(surface))).not.toEqual([])
  })

async function openGreensteelWithTierOne(
  page: Page,
  choice: (typeof capturedTierOne.augments)[number],
): Promise<{ detail: Locator; slot: (typeof capturedGreensteel.crafting_slots)[number] }> {
  const slot = capturedGreensteel.crafting_slots.find((slot) =>
    choice.slots.some(({ slug }) => slug === slot.slot_type.slug),
  )!
  const detail = await openItemWithPick(page, {
    item: capturedGreensteel,
    slotSortOrder: slot.sort_order,
    choiceName: choice.name,
    choiceListFor: ({ pathname }) =>
      pathname === `/v1/crafting-systems/${slot.crafting_system!.slug}/augments`
        ? capturedTierOne
        : undefined,
  })
  return { detail, slot }
}

for (const width of [1440, 375]) {
  test(`a list of six recipes shows them all, each inside its whole ring, at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 })
    const choice = capturedTierOne.augments.find((augment) => augment.crafting.length === 6)!
    const { detail } = await openGreensteelWithTierOne(page, choice)
    const button = detail.locator('.resources-recipe-button')
    await button.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await button.press('Enter')
    const list = detail.getByRole('group', { name: / recipes$/ })
    const recipes = list.getByRole('button')
    const options = list.locator('.resources-recipe-options')
    await expect(recipes).toHaveCount(6)
    const hiddenHeight = (): Promise<number> =>
      options.evaluate((element) => element.scrollHeight - element.clientHeight)
    expect(await hiddenHeight()).toBe(0)
    for (const recipe of await recipes.all()) {
      await expect(recipe).toBeFocused()
      await expectWholeRowRing(recipe, '.resources-recipe-options')
      await page.keyboard.press('Tab')
    }
    await button.press('Enter')
    await options.evaluate((element) => {
      const scroller = element as HTMLElement
      scroller.style.overflowY = 'scroll'
      scroller.style.scrollbarGutter = 'stable'
      scroller.style.maxHeight = '100px'
    })
    expect(await hiddenHeight()).toBeGreaterThan(0)
    await recipes.last().focus()
    await page.keyboard.press('Shift')
    await expectWholeRowRing(recipes.last(), '.resources-recipe-options')
  })

  for (const { placement, block } of [
    { placement: 'below', block: 'start' },
    { placement: 'above', block: 'end' },
  ] as const)
    test(`a recipe list opened ${placement} covers neither its button nor the augment's name at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 700 })
      const choice = capturedTierOne.augments.find((augment) => augment.crafting.length === 6)!
      const { detail } = await openGreensteelWithTierOne(page, choice)
      const line = detail.locator('.resources-craft-pick-line')
      await line.evaluate((element, block) => element.scrollIntoView({ block }), block)
      await detail.locator('.resources-recipe-button').press('Enter')
      const list = (await detail.getByRole('group', { name: / recipes$/ }).boundingBox())!
      for (const part of ['.resources-recipe-button', '.resources-hover-anchor']) {
        const box = (await line.locator(part).first().boundingBox())!
        const clearance =
          placement === 'below' ? list.y - box.y - box.height : box.y - list.y - list.height
        expect(clearance, part).toBeGreaterThanOrEqual(4 - 0.05)
      }
    })
}

test('wrapped recipe alternatives keep a single pick and its footer still at 375px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 })
  const choice = capturedTierOne.augments.find(
    (augment) => augment.slug === '15-charisma-enhancement',
  )!
  const { detail, slot } = await openGreensteelWithTierOne(page, choice)
  const button = detail.getByRole('button', { name: /^Recipe 1 of / })
  await expect(button).toHaveAccessibleName(`Recipe 1 of ${choice.crafting.length}, ${slot.name}`)
  await expect(
    detail.locator('.resources-craft-cost .fold__control, .resources-craft-total'),
  ).toHaveCount(0)
  await button.scrollIntoViewIfNeeded()
  const geometry = (): Promise<{ top: number; height: number }[]> =>
    detail
      .locator(
        '.resources-craft-cost, .resources-craft-pick > *, .resources-recipe-button, .resources-detail-actions',
      )
      .evaluateAll((elements) =>
        elements.map((element) => {
          const box = element.getBoundingClientRect()
          const origin = element.closest('.detail-card')!.getBoundingClientRect()
          return { top: box.top - origin.top, height: box.height }
        }),
      )
  const before = await geometry()
  const positions = [...choice.crafting.keys()]
  expect(positions.length).toBeGreaterThan(1)
  for (const position of [...positions, ...[...positions].reverse()]) {
    await detail.locator('.resources-recipe-button').click()
    const list = detail.getByRole('group', { name: `${slot.name} recipes`, exact: true })
    await list.getByRole('button').nth(position).click()
    await expect(list).toHaveCount(0)
    await expect(detail.locator('.resources-recipe-button')).toHaveAccessibleName(
      new RegExp(`^Recipe ${position + 1} of `),
    )
    expect(await geometry()).toEqual(before)
  }
})

test('a crafting recipe item cost opens its item card', async ({ page }) => {
  const captures = new Map<string, unknown>([
    [`/v1/items/${capturedCacophonic.slug}`, capturedCacophonic],
    [`/v1/items/${capturedDampenedCacophonic.slug}`, capturedDampenedCacophonic],
    [`/v1/crafting-systems/${capturedDampened.slug}`, capturedDampened],
  ])
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const response =
      path === '/v1/items' ? { total: 0, limit: 200, offset: 0, items: [] } : captures.get(path)
    expect(response, `Unexpected API request: ${path}`).toBeDefined()
    await route.fulfill({ json: response })
  })
  const line = capturedDampened.recipes[0].cost.find((line) => line.kind === 'item')!
  await page.setViewportSize({ width: 375, height: 900 })
  await page.goto(`/resources/items/${capturedCacophonic.slug}`)
  const systemAnchor = page
    .locator('.resources-detail-pane .resources-hover-anchor')
    .filter({ hasText: new RegExp(`^${capturedDampened.name}$`) })
  await expect(systemAnchor).toBeVisible()
  await systemAnchor.hover()
  const systemCard = page.locator('.hover-card[data-kind="craftingSystem"]')
  const costAnchor = systemCard
    .locator('.cost-line .resources-hover-anchor')
    .filter({ hasText: new RegExp(`^${line.name}$`) })
  await expect(costAnchor).toBeVisible()
  await page.keyboard.press('Alt')
  await expect(systemCard).toHaveClass(/hover-card--pinned/)
  await costAnchor.hover()
  await expect(page.locator('.hover-card[data-kind="item"] .detail-card__name')).toHaveText(
    line.name,
  )
})

for (const requestedSegment of ['6263613332164767', 'former-bracers']) {
  test(`${requestedSegment} canonicalizes without adding a history entry`, async ({ page }) => {
    await page.route('**/v1/**', async (route) => {
      const url = new URL(route.request().url())
      if (url.pathname === '/v1/items/former-bracers') {
        await route.fulfill({
          status: 308,
          headers: {
            location: `${url.origin}/v1/items/${capturedLegacyItem.slug}`,
            'access-control-allow-origin': '*',
          },
        })
        return
      }
      const response =
        url.pathname === '/v1/items'
          ? { total: 0, limit: 200, offset: 0, items: [] }
          : url.pathname === `/v1/sets/${capturedLegacySet.slug}`
            ? capturedLegacySet
            : capturedLegacyItem
      await route.fulfill({ json: response })
    })
    await page.goto('/resources/items')
    const historyLength = await page.evaluate(() => history.length)
    await page.goto(`/resources/items/${requestedSegment}`)
    await expect(page).toHaveURL(`/resources/items/${capturedLegacyItem.slug}`)
    await expect(
      page.getByRole('heading', { name: capturedLegacyItem.name, exact: true }),
    ).toBeVisible()
    expect(await page.evaluate(() => history.length)).toBe(historyLength + 1)
    await page.goBack()
    await expect(page).toHaveURL('/resources/items')
  })
}

async function routeFocusRestoreItems(
  page: Page,
  width = 1440,
  items = [
    { ...capturedArmor, slug: 'test-11000', name: 'Focus Armor 1' },
    { ...capturedArmor, slug: 'test-11001', name: 'Focus Armor 2' },
  ],
): Promise<void> {
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const item = items.find((candidate) => path === `/v1/items/${candidate.slug}`)
    const response =
      path === '/v1/items'
        ? {
            total: items.length,
            limit: 200,
            offset: 0,
            items: items.map((candidate) => ({
              slug: candidate.slug,
              name: candidate.name,
              slot: candidate.slot,
              category: candidate.category,
              item_type: candidate.item_type,
              minimum_level: candidate.minimum_level,
              enhancement_bonus: candidate.enhancement_bonus,
              icon: candidate.icon,
              pack: null,
              is_raid: false,
              is_rare: false,
              is_legacy: candidate.is_legacy,
              matched: null,
            })),
          }
        : (item ?? [])
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/resources/items')
}

async function expectCardBesideNameCell(
  page: Page,
  row: Locator,
  card: Locator,
  nextRows: Locator[],
): Promise<void> {
  const nameCell = row.locator('.ledger-cell--primary')
  await expect(nameCell).toBeVisible()
  await expect(card).toBeVisible()
  const rowBounds = await row.boundingBox()
  const nameBounds = await nameCell.boundingBox()
  const cardBounds = await card.boundingBox()
  const viewport = page.viewportSize()
  if (!rowBounds || !nameBounds || !cardBounds || !viewport)
    throw new Error('Card or name cell has no bounds')
  const canFitRight = nameBounds.x + nameBounds.width + 8 + cardBounds.width + 8 <= viewport.width
  if (canFitRight) expect(cardBounds.x).toBeCloseTo(nameBounds.x + nameBounds.width + 8, 0)
  else expect(cardBounds.x + cardBounds.width).toBeCloseTo(nameBounds.x - 8, 0)
  expect(
    cardBounds.y >= rowBounds.y + rowBounds.height + 6 ||
      cardBounds.y + cardBounds.height <= rowBounds.y - 6,
  ).toBe(true)
  for (const nextRow of nextRows) {
    const nextNameBounds = await nextRow.locator('.ledger-cell--primary').boundingBox()
    if (!nextNameBounds) throw new Error('Next row name cell has no bounds')
    expect(
      cardBounds.x < nextNameBounds.x + nextNameBounds.width &&
        cardBounds.x + cardBounds.width > nextNameBounds.x &&
        cardBounds.y < nextNameBounds.y + nextNameBounds.height &&
        cardBounds.y + cardBounds.height > nextNameBounds.y,
    ).toBe(false)
  }
}

test('startup waits for requested fonts while item data loads and the first hover card uses the final face', async ({
  page,
}) => {
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 1_000)
  let releaseFontResponses!: () => void
  const heldFontResponses = new Promise<void>((resolve) => {
    releaseFontResponses = resolve
  })
  await page.route(
    (url) => url.pathname.startsWith('/e2e/fonts/') && url.pathname.endsWith('.woff2'),
    async (route) => {
      await heldFontResponses
      await route.continue()
    },
  )
  const fontRequest = page.waitForRequest((request) => request.resourceType() === 'font')
  const itemPageRequest = page.waitForRequest(
    (request) => new URL(request.url()).pathname === '/v1/items',
  )
  const navigation = routeFocusRestoreItems(page)
  try {
    await Promise.all([fontRequest, itemPageRequest])
    await expect(page.getByRole('status', { name: 'Loading DDO Tools', exact: true })).toBeVisible()
    await expect(page.getByRole('row', { name: /Focus Armor 1/ })).toBeHidden()
  } finally {
    releaseFontResponses()
    await page.clock.resume()
  }
  await navigation
  const row = page.getByRole('row', { name: /Focus Armor 1/ })
  await expect(row).toBeVisible()
  await row.hover()
  const card = page.getByRole('dialog').filter({ hasText: 'Focus Armor 1' })
  await expect(card).toBeVisible()
  const description = card.locator('.resources-detail-description--brief')
  await expect(description).toBeVisible()
  const descriptionFont = await description.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      family: style.fontFamily,
      isLoaded: document.fonts.check(`${style.fontStyle} ${style.fontWeight} 16px "Source Sans 3"`),
    }
  })
  expect(descriptionFont.family).toContain('Source Sans 3')
  expect(descriptionFont.isLoaded).toBe(true)
})

test('clicking a list row focuses its detail without a visible focus ring, then Tab enters its actions', async ({
  page,
}) => {
  await routeFocusRestoreItems(page)
  const firstRow = page.getByRole('row', { name: /Focus Armor 1/ })
  await firstRow.click()
  const pane = page.getByRole('region', { name: 'Item details', exact: true })
  const firstTitle = pane.getByRole('heading', { name: 'Focus Armor 1', exact: true })
  await expect(firstTitle).toBeFocused()
  await expect(page.locator('.resources-detail-pane .detail-card__name:focus-visible')).toHaveCount(
    0,
  )
  await page.keyboard.press('Tab')
  await expect(
    pane.getByRole('link', { name: 'Open Focus Armor 1 on DDO Wiki', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(
    pane.getByRole('button', { name: 'Copy link to this item', exact: true }),
  ).toBeFocused()

  await page.getByRole('row', { name: /Focus Armor 2/ }).click()
  await expect(pane.getByRole('heading', { name: 'Focus Armor 2', exact: true })).toBeFocused()
  await expect(page.locator('.resources-detail-pane .detail-card__name:focus-visible')).toHaveCount(
    0,
  )
})

test('clicking Back restores the item row without opening its card', async ({ page }) => {
  await routeFocusRestoreItems(page)
  const row = page.getByRole('row', { name: /Focus Armor 1/ })
  await row.click()
  await page.mouse.move(0, 0)
  await page.getByRole('button', { name: 'Back to items', exact: true }).click()
  await expect(row).toBeFocused()
  await expect(page.locator('[data-hover-card]')).toHaveCount(0)
  await page.waitForTimeout(300)
  await expect(page.locator('[data-hover-card]')).toHaveCount(0)
})

for (const width of [1440, 375]) {
  test(`Enter opens the detail, Escape restores the row, and ArrowDown opens the next card at ${width}px`, async ({
    page,
  }) => {
    await routeFocusRestoreItems(page, width)
    const firstRow = page.getByRole('row', { name: /Focus Armor 1/ })
    const nextRow = page.getByRole('row', { name: /Focus Armor 2/ })
    const search = page.getByRole('searchbox', { name: 'Search items', exact: true })
    await search.focus()
    await page.keyboard.press('ArrowDown')
    await expect(firstRow).toBeFocused()
    await expect(page).toHaveURL(/\/resources\/items$/)
    await page.keyboard.press('Enter')
    const title = page
      .getByRole('region', { name: 'Item details', exact: true })
      .getByRole('heading', { name: 'Focus Armor 1', exact: true })
    await expect(title).toBeFocused()
    await expect(title).toHaveAttribute('tabindex', '-1')
    await expect(
      page.locator('.resources-detail-pane .detail-card__name:focus-visible'),
    ).toHaveCount(1)
    await expect(page.locator('[data-hover-card]')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/resources\/items$/)
    await expect(firstRow).toBeFocused()
    await page.waitForTimeout(300)
    await expect(page.locator('[data-hover-card]')).toHaveCount(0)
    await page.keyboard.press('ArrowDown')
    await expect(nextRow).toBeFocused()
    await expect(page.locator('[data-hover-card]')).toContainText('Focus Armor 2')
  })
}

test('hover cards align links, leave keyboard rows visible, and clear tall row anchors', async ({
  page,
}) => {
  const armorItems = Array.from({ length: 12 }, (_, index) => ({
    ...capturedArmor,
    slug: `test-${10000 + index}`,
    name: `Beholder Plate Armor ${index + 1}`,
  }))
  const listItems = [
    ...armorItems.slice(0, 5),
    capturedRunearm,
    capturedNecklace,
    ...armorItems.slice(5),
  ]
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const item = listItems.find((candidate) => path === `/v1/items/${candidate.slug}`)
    const response =
      path === '/v1/items'
        ? {
            total: listItems.length,
            limit: 200,
            offset: 0,
            items: listItems.map((candidate) => ({
              slug: candidate.slug,
              name: candidate.name,
              slot: candidate.slot,
              category: candidate.category,
              item_type: candidate.item_type,
              minimum_level: candidate.minimum_level,
              enhancement_bonus: candidate.enhancement_bonus,
              icon: candidate.icon,
              pack: null,
              is_raid: false,
              is_rare: false,
              is_legacy: candidate.is_legacy,
              matched: null,
            })),
          }
        : path === `/v1/quests/${capturedNecklace.quests[0].slug}`
          ? { ...capturedNecklace.quests[0], items: [], augments: [] }
          : (item ?? [])
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })

  await page.goto(`/resources/items/${capturedNecklace.slug}`)
  const pane = page.getByRole('region', { name: 'Item details', exact: true })
  const questAnchor = pane
    .locator('.resources-item-source-row .resources-hover-anchor')
    .filter({ hasText: capturedNecklace.quests[0].name })
  await expect(questAnchor).toBeVisible()
  const questBounds = await questAnchor.boundingBox()
  if (!questBounds) throw new Error('Quest anchor has no bounds')
  const card = page.locator('[data-hover-card]')
  await questAnchor.hover({ position: { x: 4, y: questBounds.height / 2 } })
  await expect(card).toBeVisible()
  await expect(card).toContainText(capturedNecklace.quests[0].name)
  const firstQuestCardBounds = await card.boundingBox()
  await page.mouse.move(0, 0)
  await expect(card).toHaveCount(0)
  await questAnchor.hover({ position: { x: questBounds.width / 2, y: questBounds.height / 2 } })
  await expect(card).toBeVisible()
  await expect(card).toContainText(capturedNecklace.quests[0].name)
  const secondQuestCardBounds = await card.boundingBox()
  expect(firstQuestCardBounds?.x).toBeCloseTo(questBounds.x, 0)
  expect(secondQuestCardBounds?.x).toBeCloseTo(questBounds.x, 0)

  await page.mouse.move(0, 0)
  const rows = page.locator('.resources-picker .ledger-row')
  const search = page.getByRole('searchbox', { name: 'Search items', exact: true })
  await search.focus()
  for (let rowIndex = 0; rowIndex <= 4; rowIndex++) {
    await page.keyboard.press('ArrowDown')
    await expect(rows.nth(rowIndex)).toBeFocused()
    await expect(card.locator('.detail-card__name')).toHaveText(
      `Beholder Plate Armor ${rowIndex + 1}`,
    )
    await expectCardBesideNameCell(page, rows.nth(rowIndex), card, [
      rows.nth(rowIndex + 1),
      rows.nth(rowIndex + 2),
    ])
  }

  await search.focus()
  await expect(card).toHaveCount(0)
  const lowRow = rows.nth(5)
  await lowRow.hover({ position: { x: 40, y: 16 } })
  await expect(card).toBeVisible()
  await expect(card.locator('.detail-card__name')).toHaveText(capturedRunearm.name)
  const lowRowBounds = await lowRow.boundingBox()
  const tallCardBounds = await card.boundingBox()
  if (!lowRowBounds || !tallCardBounds) throw new Error('Low row has no bounds')
  expect(
    tallCardBounds.y >= lowRowBounds.y + lowRowBounds.height + 6 ||
      tallCardBounds.y + tallCardBounds.height <= lowRowBounds.y - 6,
  ).toBe(true)

  await lowRow.click({ position: { x: 40, y: 16 } })
  await expect(pane.getByRole('heading', { name: capturedRunearm.name, exact: true })).toBeVisible()
  await page.waitForTimeout(350)
  expect((await card.boundingBox())?.x).toBeCloseTo(tallCardBounds.x, 0)
  const detailPaneBounds = await pane.boundingBox()
  if (!detailPaneBounds) throw new Error('Detail pane has no bounds')
  expect((await card.boundingBox())?.x).toBeLessThan(detailPaneBounds.x)
})

test('keyboard enchantment cards sit beside their name cells', async ({ page }) => {
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(
        path === `/v1/items/${capturedRing.slug}`
          ? capturedRing
          : path === `/v1/sets/${capturedSet.slug}`
            ? capturedSet
            : path === '/v1/items'
              ? { total: 0, limit: 200, offset: 0, items: [] }
              : [],
      ),
    })
  })
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto(`/resources/items/${capturedRing.slug}`)
  const pane = page.getByRole('region', { name: 'Item details', exact: true })
  const rows = pane.locator(
    '.resources-effect-ledger .ledger-row:not(.ledger-row--heading):not(.ledger-row--subheading)',
  )
  const card = page.locator('.hover-card[data-kind="enchantment"]')
  await pane.locator('.resources-effect-ledger .ledger-header-cell').first().focus()
  await page.keyboard.press('Tab')
  for (let rowIndex = 0; rowIndex < 2; rowIndex++) {
    if (rowIndex > 0) await page.keyboard.press('ArrowDown')
    await expect(rows.nth(rowIndex)).toBeFocused()
    await expect(card).toBeVisible()
    await expect(card).not.toContainText('Loading bonus…')
    await expectCardBesideNameCell(page, rows.nth(rowIndex), card, [
      rows.nth(rowIndex + 1),
      rows.nth(rowIndex + 2),
    ])
  }
})

for (const responseDelayMs of [350, 1500]) {
  test(`a ${responseDelayMs} ms item response keeps its card on one side of a low row`, async ({
    page,
  }) => {
    const listItems = Array.from({ length: 20 }, (_, index) => ({
      ...capturedArmor,
      slug: `test-${11000 + index}`,
      name: `Beholder Plate Armor ${index + 1}`,
    }))
    let delayedItemSlug: string | null = null
    let releaseItemResponse: () => void = () => {}
    const itemResponseReady = new Promise<void>((resolve) => {
      releaseItemResponse = resolve
    })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.route('**/v1/**', async (route) => {
      const path = new URL(route.request().url()).pathname
      const item = listItems.find((candidate) => path === `/v1/items/${candidate.slug}`)
      if (item && item.slug === delayedItemSlug) await itemResponseReady
      const response =
        path === '/v1/items'
          ? {
              total: listItems.length,
              limit: 200,
              offset: 0,
              items: listItems.map((candidate) => ({
                slug: candidate.slug,
                name: candidate.name,
                slot: candidate.slot,
                category: candidate.category,
                item_type: candidate.item_type,
                minimum_level: candidate.minimum_level,
                enhancement_bonus: candidate.enhancement_bonus,
                icon: candidate.icon,
                pack: null,
                is_raid: false,
                is_rare: false,
                is_legacy: candidate.is_legacy,
                matched: null,
              })),
            }
          : (item ?? [])
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(response),
      })
    })

    await page.goto('/resources/items')
    const rows = page.locator('.resources-picker .ledger-row')
    await expect(rows.first()).toBeVisible()
    const targetRowIndex = await rows.evaluateAll((renderedRows) => {
      const visibleRows = renderedRows
        .map((row, index) => ({ index, top: row.getBoundingClientRect().top }))
        .filter(({ top }) => top >= 620 && top <= 680)
      return visibleRows[0]?.index ?? -1
    })
    expect(targetRowIndex).toBeGreaterThanOrEqual(0)
    const row = rows.nth(targetRowIndex)
    const rowBounds = await row.boundingBox()
    const rowId = await row.getAttribute('data-row-key')
    if (!rowBounds || !rowId) throw new Error('Delayed item row has no bounds or id')
    delayedItemSlug = rowId
    await row.hover({ position: { x: 40, y: rowBounds.height / 2 } })
    const card = page.locator('[data-hover-card]')
    await expect(card).toHaveCount(0)
    await page.waitForTimeout(350)
    await expect(card).toHaveCount(0)

    const cardMounts = await page.evaluateHandle(() => {
      const count = { value: 0 }
      const observer = new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node instanceof HTMLElement && node.matches('[data-hover-card]')) count.value++
          }
        }
      })
      observer.observe(document.body, { childList: true })
      return { count, observer }
    })
    if (responseDelayMs === 1500) {
      await page.waitForTimeout(responseDelayMs - 350)
      await expect(card).toContainText('Loading item…')
      const loadingCardBounds = await card.boundingBox()
      if (!loadingCardBounds) throw new Error('Loading card has no bounds')
      expect(loadingCardBounds.y + loadingCardBounds.height).toBeLessThanOrEqual(rowBounds.y - 6)
    }
    releaseItemResponse()
    await expect(card.locator('.detail-card__name')).toHaveText(
      listItems.find((item) => item.slug === delayedItemSlug)?.name ?? '',
    )
    await expect(card).not.toContainText('Loading item…')
    const loadedCardBounds = await card.boundingBox()
    if (!loadedCardBounds) throw new Error('Loaded card has no bounds')
    expect(loadedCardBounds.y).toBeLessThan(rowBounds.y - 6)
    expect(loadedCardBounds.y + loadedCardBounds.height).toBeLessThanOrEqual(rowBounds.y - 6)
    await page.waitForTimeout(100)
    expect((await card.boundingBox())?.y).toBeCloseTo(loadedCardBounds.y, 0)
    expect(
      await cardMounts.evaluate(({ count, observer }) => {
        observer.disconnect()
        return count.value
      }),
    ).toBe(1)
    await cardMounts.dispose()
    const cardSpace = await card.evaluate(
      (element, anchor) => {
        const content = element.querySelector<HTMLElement>('.hover-card__content')!
        const style = getComputedStyle(element)
        const verticalChrome =
          Number.parseFloat(style.paddingTop) +
          Number.parseFloat(style.paddingBottom) +
          Number.parseFloat(style.borderTopWidth) +
          Number.parseFloat(style.borderBottomWidth)
        return {
          naturalHeight: content.getBoundingClientRect().height + verticalChrome,
          availableAbove: anchor.top - 6 - 8,
          availableBelow: window.innerHeight - 8 - (anchor.bottom + 6),
          viewportCap: window.innerHeight * 0.7,
          inlineCap: element.style.maxHeight ? Number.parseFloat(element.style.maxHeight) : null,
          isOverflowing: element.scrollHeight > element.clientHeight + 1,
        }
      },
      { top: rowBounds.y, bottom: rowBounds.y + rowBounds.height },
    )
    expect(cardSpace.availableAbove).toBeGreaterThan(cardSpace.availableBelow)
    expect(cardSpace.naturalHeight).toBeGreaterThan(cardSpace.availableBelow)
    if (cardSpace.naturalHeight <= cardSpace.availableAbove) {
      expect(cardSpace.inlineCap).toBeNull()
      if (cardSpace.naturalHeight <= cardSpace.viewportCap)
        expect(cardSpace.isOverflowing).toBe(false)
    } else {
      expect(cardSpace.inlineCap).toBeCloseTo(
        Math.min(cardSpace.availableAbove, cardSpace.viewportCap),
        0,
      )
      expect(cardSpace.isOverflowing).toBe(true)
    }
  })
}

test('rapid row navigation only prefetches after a deliberate stop', async ({ page }) => {
  await page.clock.install()
  const rapidItems = Array.from({ length: 40 }, (_, index) => ({
    ...capturedArmor,
    slug: `test-${12000 + index}`,
    name: `Rapid Armor ${index + 1}`,
  }))
  await routeFocusRestoreItems(page, 1440, rapidItems)
  await expect(page.locator(`[data-row-key="${rapidItems[0].slug}"]`)).toBeVisible()
  await page.clock.pauseAt(Date.now() + 10_000)
  const requiredItemSlug = (requestUrl: string): string | null => {
    const url = new URL(requestUrl)
    if (url.pathname === '/v1/items' && url.searchParams.get('view') === 'full')
      return url.searchParams.get('slug')
    return url.pathname.match(/^\/v1\/items\/([a-z0-9-]+)$/)?.[1] ?? null
  }
  const requestedItemSlugs: string[] = []
  page.on('request', (request) => {
    const slug = requiredItemSlug(request.url())
    if (slug !== null) requestedItemSlugs.push(slug)
  })
  const search = page.getByRole('searchbox', { name: 'Search items', exact: true })
  await search.focus()
  for (let rowIndex = 0; rowIndex < 30; rowIndex++) {
    await page.keyboard.press('ArrowDown')
    await page.clock.runFor(40)
    await expect(page.locator(`[data-row-key="${rapidItems[rowIndex].slug}"]`)).toBeFocused()
  }
  expect(requestedItemSlugs).toEqual([])
  const stoppedItem = rapidItems[30]
  const stoppedRowRequest = page.waitForRequest(
    (request) => requiredItemSlug(request.url()) === stoppedItem.slug,
  )
  await page.keyboard.press('ArrowDown')
  await expect(page.locator(`[data-row-key="${stoppedItem.slug}"]`)).toBeFocused()
  await page.clock.runFor(100)
  await stoppedRowRequest
  expect([...new Set(requestedItemSlugs)]).toEqual([stoppedItem.slug])
  await expect(page.locator('.hover-card[data-kind="item"]')).toHaveCount(0)
  await page.clock.runFor(200)
  await expect(page.locator('.hover-card[data-kind="item"] .detail-card__name')).toHaveText(
    stoppedItem.name,
  )
  expect([...new Set(requestedItemSlugs)]).toEqual([stoppedItem.slug])
})

test('Escape dismisses a pointer card pinned before its item loads', async ({ page }) => {
  await routeFocusRestoreItems(page)
  await page.route('**/v1/items/test-11000', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000))
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ...capturedArmor, slug: 'test-11000', name: 'Focus Armor 1' }),
    })
  })
  const row = page.getByRole('row', { name: /Focus Armor 1/ })
  await row.hover()
  await page.keyboard.press('Alt')
  await page.keyboard.press('Escape')
  await page.mouse.move(0, 0)
  await page.waitForTimeout(3200)
  await expect(page.locator('.hover-card[data-kind="item"]')).toHaveCount(0)
})

test('a cached neighboring row card appears within 100 ms of pointer entry', async ({ page }) => {
  await routeFocusRestoreItems(page)
  const firstRow = page.getByRole('row', { name: /Focus Armor 1/ })
  const secondRow = page.getByRole('row', { name: /Focus Armor 2/ })
  const card = page.locator('.hover-card[data-kind="item"]')
  await secondRow.hover()
  await expect(card.locator('.detail-card__name')).toHaveText('Focus Armor 2')
  await page.mouse.move(0, 0)
  await expect(card).toHaveCount(0)
  await page.waitForTimeout(301)
  await firstRow.hover()
  await expect(card.locator('.detail-card__name')).toHaveText('Focus Armor 1')
  const secondRowBounds = await secondRow.boundingBox()
  if (!secondRowBounds) throw new Error('Second row has no bounds')
  const swap = await page.evaluateHandle(() => {
    const row = document.querySelector<HTMLElement>('[data-row-key="test-11001"]')
    if (!row) throw new Error('Second row is missing')
    const duration = new Promise<number>((resolve) => {
      row.addEventListener(
        'mouseenter',
        () => {
          const enteredAt = performance.now()
          const observer = new MutationObserver(() => {
            const name = document.querySelector<HTMLElement>(
              '.hover-card[data-kind="item"] .detail-card__name',
            )
            if (name?.textContent !== 'Focus Armor 2') return
            observer.disconnect()
            resolve(performance.now() - enteredAt)
          })
          observer.observe(document.body, { childList: true, subtree: true, attributes: true })
        },
        { once: true },
      )
    })
    return { duration }
  })
  await page.mouse.move(secondRowBounds.x + 40, secondRowBounds.y + secondRowBounds.height / 2)
  expect(await swap.evaluate(({ duration }) => duration)).toBeLessThan(100)
  await swap.dispose()
  await expect(card.locator('.detail-card__name')).toHaveText('Focus Armor 2')
})

test('capped list and nested cards keep their height and viewport margin', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 500 })
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const response =
      path === '/v1/items'
        ? {
            total: 1,
            limit: 200,
            offset: 0,
            items: [
              {
                slug: capturedRunearm.slug,
                name: capturedRunearm.name,
                slot: capturedRunearm.slot,
                category: capturedRunearm.category,
                item_type: capturedRunearm.item_type,
                minimum_level: capturedRunearm.minimum_level,
                enhancement_bonus: capturedRunearm.enhancement_bonus,
                icon: capturedRunearm.icon,
                pack: null,
                is_raid: false,
                is_rare: false,
                is_legacy: capturedRunearm.is_legacy,
                matched: null,
              },
            ],
          }
        : path === `/v1/items/${capturedRing.slug}`
          ? capturedRing
          : path === `/v1/items/${capturedRunearm.slug}`
            ? capturedRunearm
            : path === `/v1/sets/${capturedSet.slug}`
              ? capturedSet
              : []
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })

  const stableCap = async (selector: string): Promise<void> => {
    const card = page.locator(selector)
    await expect.poll(async () => card.evaluate((element) => element.style.maxHeight)).not.toBe('')
    const measurements = await card.evaluate(async (element) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const readings: { maxHeight: string; bottom: number }[] = []
      const record = (): void => {
        readings.push({
          maxHeight: element.style.maxHeight,
          bottom: element.getBoundingClientRect().bottom,
        })
      }
      record()
      const observer = new MutationObserver(record)
      observer.observe(element, { attributes: true, attributeFilter: ['style'] })
      await new Promise((resolve) => window.setTimeout(resolve, 1300))
      observer.disconnect()
      record()
      return readings
    })
    expect(measurements[0].maxHeight).not.toBe('')
    for (const measurement of measurements) {
      expect(measurement.maxHeight).toBe(measurements[0].maxHeight)
      expect(measurement.bottom).toBeCloseTo(measurements[0].bottom, 0)
      expect(measurement.bottom).toBeLessThanOrEqual(492)
    }
  }

  await page.goto(`/resources/items/${capturedRing.slug}`)
  const listRow = page.locator('.resources-picker .ledger-row').first()
  await listRow.hover()
  const listCard = page.locator('[data-hover-card][data-depth="0"]')
  await expect(listCard.locator('.detail-card__name')).toHaveText(capturedRunearm.name)
  await stableCap('[data-hover-card][data-depth="0"]')

  await page.mouse.move(0, 0)
  await expect(listCard).toHaveCount(0)
  const setBand = page
    .getByRole('region', { name: 'Item details', exact: true })
    .locator('.resources-effect-ledger .ledger-row--heading')
    .filter({ hasText: capturedSet.name })
  await setBand.hover()
  const setCard = page.getByRole('dialog').filter({ hasText: capturedSet.name })
  await expect(setCard).toBeVisible()
  await page.keyboard.press('Alt')
  await expect(setCard).toHaveClass(/hover-card--pinned/)
  const runearmPiece = setCard.getByRole('button', {
    name: capturedSet.items[1].name,
    exact: false,
  })
  await runearmPiece.hover()
  const nestedCard = page.locator('[data-hover-card][data-depth="1"]')
  await expect(nestedCard.locator('.detail-card__name')).toHaveText(capturedRunearm.name)
  await stableCap('[data-hover-card][data-depth="1"]')
})

test('socket row symbols keep their shape, colour, and mobile bounds', async ({ page }) => {
  const itemResponses = [capturedSunlight, capturedDinosaur, capturedRedArmor]
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const item = itemResponses.find((response) => path === `/v1/items/${response.slug}`)
    const response =
      item ??
      (path === '/v1/items'
        ? {
            total: itemResponses.length,
            limit: 200,
            offset: 0,
            items: itemResponses.map((itemResponse) => ({
              slug: itemResponse.slug,
              name: itemResponse.name,
              slot: itemResponse.slot,
              category: itemResponse.category,
              item_type: itemResponse.item_type,
              minimum_level: itemResponse.minimum_level,
              enhancement_bonus: itemResponse.enhancement_bonus,
              icon: itemResponse.icon,
              pack: null,
              is_raid: false,
              is_rare: false,
              is_legacy: itemResponse.is_legacy,
              matched: null,
            })),
          }
        : path === '/v1/augments'
          ? { total: 0, limit: 200, offset: 0, augments: [] }
          : [])
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })

  await page.goto(`/resources/items/${capturedSunlight.slug}`)
  const pane = page.getByRole('region', { name: 'Item details', exact: true })
  const sun = pane.locator('.augment-slot-symbol--sun')
  await expect(sun).toHaveText('S')
  const sunBounds = await sun.boundingBox()
  expect(sunBounds?.width).toBe(26)
  expect(sunBounds?.height).toBe(26)
  await page.getByRole('row', { name: new RegExp(capturedSunlight.name) }).hover()
  await expect(page.locator('[data-hover-card] .augment-slot-symbol--sun')).toHaveText('S')
  await page.mouse.move(0, 0)

  await page.goto(`/resources/items/${capturedDinosaur.slug}`)
  await expect(pane.locator('.augment-slot-symbol--dino')).toHaveCount(0)
  await expect(pane.locator('.augment-slot-symbol')).toHaveCount(
    capturedDinosaur.augment_sockets.length,
  )
  for (const slot of capturedDinosaur.crafting_slots) {
    await expect(pane.locator(`[data-row-key="socket-${slot.sort_order}"]`)).toBeVisible()
  }
  await page.setViewportSize({ width: 375, height: 800 })
  const longWord = pane.locator(
    `[data-row-key="socket-${capturedDinosaur.crafting_slots[0].sort_order}"] .resources-effect-name`,
  )
  await expect
    .poll(async () => {
      const bounds = await longWord.boundingBox()
      return bounds ? bounds.x + bounds.width : Infinity
    })
    .toBeLessThanOrEqual(375)
  await page.goto(`/resources/items/${capturedRedArmor.slug}`)
  await expect(pane.locator('.augment-slot-symbol')).toHaveCount(
    capturedRedArmor.augment_sockets.length,
  )
  const symbolRightEdges = await pane
    .locator('.augment-slot-symbol')
    .evaluateAll((symbols) => symbols.map((symbol) => symbol.getBoundingClientRect().right))
  expect(Math.max(...symbolRightEdges)).toBeLessThanOrEqual(375)
  const colorless = pane.locator('.augment-slot-symbol--colorless')
  for (const [theme, stoneToken] of [
    ['dark', '--stone-300'],
    ['light', '--stone-200'],
  ] as const) {
    await page.evaluate((chosenTheme) => {
      document.documentElement.dataset.theme = chosenTheme
    }, theme)
    const colors = await colorless.evaluate((button, token) => {
      const swatch = document.createElement('span')
      swatch.style.backgroundColor = `var(${token})`
      document.body.append(swatch)
      const expectedBackground = getComputedStyle(swatch).backgroundColor
      swatch.remove()
      const style = getComputedStyle(button)
      return { background: style.backgroundColor, expectedBackground, ink: style.color }
    }, stoneToken)
    expect(colors.background).toBe(colors.expectedBackground)
    expect(colors.ink).toBe('rgb(20, 17, 14)')
  }
})

test('the item pane keeps the original kicker and title positions at desktop width', async ({
  page,
}) => {
  const item = { ...capturedArmor, slug: 'test-633', name: 'Armor of Sunlight' }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const response = path === '/v1/items/test-633' ? item : []
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })
  await page.goto('/resources/items/test-633')
  const pane = page.getByRole('region', { name: 'Item details', exact: true })
  const title = pane.getByRole('heading', {
    name: 'Armor of Sunlight',
    level: 2,
    exact: true,
  })
  await expect(title).toBeVisible()
  const positions = await pane.locator('.detail-card__header').evaluate((header) => {
    const kicker = header.querySelector<HTMLElement>('.detail-card__kicker-row .section-label')!
    const title = header.querySelector<HTMLElement>('.detail-card__name')!
    return {
      kickerToTitle: title.getBoundingClientRect().y - kicker.getBoundingClientRect().y,
      titleY: title.getBoundingClientRect().y - header.getBoundingClientRect().y,
      titleYInPane:
        title.getBoundingClientRect().y -
        header.closest('[data-detail-pane]')!.getBoundingClientRect().y,
    }
  })
  expect(Math.round(positions.kickerToTitle)).toBe(18)
  expect(Math.round(positions.titleY)).toBe(33)
  expect(Math.round(positions.titleYInPane)).toBe(74)
})

test('Escape from a tabbed detail pane returns to its focused list row at wide and narrow widths', async ({
  page,
}) => {
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const response =
      path === '/v1/items'
        ? {
            total: 1,
            limit: 200,
            offset: 0,
            items: [
              {
                slug: capturedRing.slug,
                name: capturedRing.name,
                slot: capturedRing.slot,
                category: capturedRing.category,
                item_type: capturedRing.item_type,
                minimum_level: capturedRing.minimum_level,
                enhancement_bonus: capturedRing.enhancement_bonus,
                icon: capturedRing.icon,
                pack: null,
                is_raid: false,
                is_rare: false,
                is_legacy: capturedRing.is_legacy,
                matched: null,
              },
            ],
          }
        : path === `/v1/items/${capturedRing.slug}`
          ? capturedRing
          : path === `/v1/sets/${capturedSet.slug}`
            ? capturedSet
            : []
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })

  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/resources/items')
    const row = page.getByRole('row', { name: /Adversion/ })
    await expect(row).toBeVisible()
    const pane = page.getByRole('region', { name: 'Item details', exact: true })
    const ringHeading = pane.getByRole('heading', { name: capturedRing.name, exact: true })
    const copyLink = pane.getByRole('button', {
      name: 'Copy link to this item',
      exact: true,
    })

    await row.focus()
    await page.keyboard.press('Enter')
    await expect(ringHeading).toBeVisible()
    await copyLink.focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(copyLink).toBeFocused()
    await expect(page.getByRole('tooltip')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(`/resources/items/${capturedRing.slug}$`))
    await expect(ringHeading).toBeVisible()
    await expect(copyLink).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/resources\/items$/)
    await expect(row).toBeFocused()
    await expect(row).toBeInViewport()
    await expect(ringHeading).toHaveCount(0)

    await page.keyboard.press('Enter')
    await expect(ringHeading).toBeVisible()
    await page.keyboard.press('Tab')
    await expect
      .poll(() => pane.evaluate((element) => element.contains(document.activeElement)))
      .toBe(true)
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/resources\/items$/)
    await expect(row).toBeFocused()
    await expect(row).toBeInViewport()
    await expect(ringHeading).toHaveCount(0)
  }
})

test('every sortable heading shows the hand cursor in the list and on the card', async ({
  page,
}) => {
  await routeFocusRestoreItems(page)
  await page.getByRole('row', { name: /Focus Armor 1/ }).click()
  await expect(page.locator('.resources-detail-pane .ledger-header-cell').first()).toBeVisible()
  const headings = await page.locator('.ledger-header-cell').evaluateAll((cells) =>
    cells.map((cell) => ({
      heading: cell.textContent,
      isSortable: cell.hasAttribute('aria-sort'),
      isOnCard: cell.closest('.resources-detail-pane') !== null,
      cellCursor: getComputedStyle(cell).cursor,
      labelCursor: getComputedStyle(cell.querySelector('.ledger-header-label')!).cursor,
    })),
  )
  for (const isOnCard of [false, true])
    expect(headings.filter((heading) => heading.isOnCard === isOnCard)).not.toHaveLength(0)
  for (const { heading, isSortable, cellCursor, labelCursor } of headings)
    expect({ heading, cellCursor, labelCursor }).toEqual({
      heading,
      cellCursor: 'grab',
      labelCursor: isSortable ? 'pointer' : 'grab',
    })
})

test('Escape cancels a keyboard column move in the detail enchantment ledger without closing the detail', async ({
  page,
}) => {
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(
        path === `/v1/items/${capturedRing.slug}`
          ? capturedRing
          : path === `/v1/sets/${capturedSet.slug}`
            ? capturedSet
            : path === '/v1/items'
              ? { total: 0, limit: 200, offset: 0, items: [] }
              : [],
      ),
    })
  })
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto(`/resources/items/${capturedRing.slug}`)
  const pane = page.getByRole('region', { name: 'Item details', exact: true })
  const headers = pane.locator('.resources-effect-ledger .ledger-header-cell')
  const typeHeader = headers.filter({ hasText: 'Type' })
  const firstColumnKey = await headers.first().getAttribute('data-column-key')
  await typeHeader.focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(typeHeader).toBeFocused()
  await expect(page.getByRole('tooltip')).toBeVisible()
  await page.keyboard.press('m')
  await expect(typeHeader).toHaveClass(/ledger-header-cell--dragging/)
  await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  await page.keyboard.press('ArrowRight')
  await expect(pane.locator('.ledger-header-cell--over')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(typeHeader).not.toHaveClass(/ledger-header-cell--dragging/)
  await expect(page.getByRole('tooltip')).toHaveCount(0)

  await expect(page).toHaveURL(new RegExp(`/resources/items/${capturedRing.slug}$`))
  await expect(headers.first()).toHaveAttribute('data-column-key', firstColumnKey!)
  await expect(typeHeader).toBeFocused()

  await page.keyboard.press('Escape')

  await expect(page).toHaveURL(/\/resources\/items$/)
})

for (const width of [1440, 375]) {
  test(`detail sections share the title facts left edge at ${width}px`, async ({ page }) => {
    const items = [capturedWeapon, capturedArmor, capturedShield, capturedRing]
    await page.route('**/v1/**', async (route) => {
      const path = new URL(route.request().url()).pathname
      const item = items.find((candidate) => path === `/v1/items/${candidate.slug}`)
      const response =
        path === '/v1/items'
          ? {
              total: items.length,
              limit: 200,
              offset: 0,
              items: items.map((candidate) => ({
                slug: candidate.slug,
                name: candidate.name,
                slot: candidate.slot,
                category: candidate.category,
                item_type: candidate.item_type,
                minimum_level: candidate.minimum_level,
                enhancement_bonus: candidate.enhancement_bonus,
                icon: candidate.icon,
                pack: null,
                is_raid: false,
                is_rare: false,
                is_legacy: candidate.is_legacy,
                matched: null,
              })),
            }
          : path === `/v1/sets/${capturedSet.slug}`
            ? capturedSet
            : (item ?? [])
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(response),
      })
    })

    await page.setViewportSize({ width, height: 800 })
    for (const item of items) {
      await page.goto(`/resources/items/${item.slug}`)
      const detailPane = page.getByRole('region', { name: 'Item details', exact: true })
      await expect(detailPane.getByRole('heading', { name: item.name, exact: true })).toBeVisible()
      const moreButton = detailPane.getByRole('button', { name: 'More details', exact: true })
      if (await moreButton.count()) await moreButton.click()
      const leftEdges = await detailPane.evaluate((pane) => {
        const selectors = {
          titleFact: '.detail-card__header .detail-card__fact',
          factGrid: '.detail-fact-grid',
          firstFactCell: '.detail-fact-grid__cell',
          drBypass: '.detail-dr-bypass',
          toggle: '.detail-stats .fold__action',
          extras: '.detail-extras',
          description: '.resources-detail-description',
          effects: '.resources-effect-ledger',
        }
        return Object.fromEntries(
          Object.entries(selectors).flatMap(([name, selector]) => {
            const element = pane.querySelector(selector)
            return element ? [[name, Number(element.getBoundingClientRect().left.toFixed(2))]] : []
          }),
        )
      })
      expect(leftEdges.titleFact).toBeDefined()
      const paneBounds = await detailPane.boundingBox()
      expect(leftEdges.titleFact - paneBounds!.x).toBeCloseTo(15, 1)
      for (const name of ['toggle', 'extras', 'description', 'effects']) {
        expect(leftEdges[name], `${item.name} at ${width}px is missing ${name}`).toBeDefined()
      }
      if (item.slug !== capturedRing.slug) expect(leftEdges.firstFactCell).toBeDefined()
      if (item.slug === capturedWeapon.slug || item.slug === capturedShield.slug) {
        expect(leftEdges.drBypass).toBeDefined()
      }
      expect(
        Object.entries(leftEdges).every(([, left]) => Math.abs(left - leftEdges.titleFact) <= 0.5),
        `${item.name} at ${width}px: ${JSON.stringify(leftEdges)}`,
      ).toBe(true)
      console.info(`${item.name} at ${width}px: ${JSON.stringify(leftEdges)}`)
    }
  })
}

test('list selections share one history entry across a reload-free resize', async ({ page }) => {
  const items = [capturedRing, capturedArmor, capturedNecklace]
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const item = items.find((candidate) => path === `/v1/items/${candidate.slug}`)
    const response =
      path === '/v1/items'
        ? {
            total: items.length,
            limit: 200,
            offset: 0,
            items: items.map((candidate) => ({
              slug: candidate.slug,
              name: candidate.name,
              slot: candidate.slot,
              category: candidate.category,
              item_type: candidate.item_type,
              minimum_level: candidate.minimum_level,
              enhancement_bonus: candidate.enhancement_bonus,
              icon: candidate.icon,
              pack: null,
              is_raid: false,
              is_rare: false,
              is_legacy: candidate.is_legacy,
              matched: null,
            })),
          }
        : path === `/v1/sets/${capturedSet.slug}`
          ? capturedSet
          : (item ?? [])
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })

  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto('/')
  await page.goto('/resources/items')
  const picker = page.locator('.resources-picker')
  const pane = page.getByRole('region', { name: 'Item details', exact: true })
  await expect(picker).toBeVisible()
  const search = picker.getByRole('searchbox', { name: 'Search items', exact: true })
  await search.fill('e')
  const initialHistoryLength = await page.evaluate(() => window.history.length)

  for (const item of items) {
    await picker.getByRole('row', { name: item.name, exact: false }).click()
    await expect(pane.getByRole('heading', { name: item.name, exact: true })).toBeVisible()
  }
  expect(await page.evaluate(() => window.history.length)).toBe(initialHistoryLength + 1)
  await page.setViewportSize({ width: 375, height: 800 })
  await expect(picker).toHaveCount(0)
  await expect(pane).toBeVisible()
  await page.getByRole('button', { name: 'Back to items', exact: true }).click()
  await expect(page).toHaveURL(/\/resources\/items\?q=e$/)
  await expect(picker).toBeVisible()
  await expect(search).toHaveValue('e')
  await expect(pane).toHaveCount(0)

  await page.setViewportSize({ width: 1440, height: 800 })
  await expect(picker).toBeVisible()
  for (const item of items) {
    await picker.getByRole('row', { name: item.name, exact: false }).click()
    await expect(pane.getByRole('heading', { name: item.name, exact: true })).toBeVisible()
  }
  await page.setViewportSize({ width: 375, height: 800 })
  await expect(picker).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/\/resources\/items\?q=e$/)
  await expect(picker).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
})

test('Tab wraps from the last visible set piece to the first bonus', async ({ page }) => {
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const response =
      path === `/v1/items/${capturedRing.slug}`
        ? capturedRing
        : path === `/v1/sets/${capturedSet.slug}`
          ? capturedSet
          : path === '/v1/items'
            ? { total: 0, limit: 200, offset: 0, items: [] }
            : []
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })

  await page.goto(`/resources/items/${capturedRing.slug}`)
  const detailPane = page.getByRole('region', { name: 'Item details', exact: true })
  const setBand = detailPane
    .locator('.resources-effect-ledger .ledger-row--heading')
    .filter({ hasText: capturedSet.name })
  await setBand.hover()
  const setCard = page.getByRole('dialog').filter({ hasText: capturedSet.name })
  await expect(setCard).toBeVisible()
  await page.keyboard.press('Alt')
  await expect(setCard).toHaveClass(/hover-card--pinned/)
  await expect(setCard).toBeFocused()

  const firstBonus = setCard.locator('.resources-hover-effect-row[tabindex="0"]').first()
  await expect(firstBonus).toBeVisible()
  const items = setCard.locator('[data-section-key="items"]')
  await items.locator('.fold__control').click()
  const lastPiece = items.getByRole('button', { name: capturedSet.items.at(-1)!.name, exact: true })
  await expect(lastPiece).toBeVisible()
  await lastPiece.focus()
  await expect(lastPiece).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(firstBonus).toBeFocused()
})

test('the full pane breadcrumb survives a three-deep stack and a narrow resize', async ({
  page,
}) => {
  const thirdSetPiece = capturedSet.items.find((item) => item.name === 'Bracers of the Fallen Hero')
  if (!thirdSetPiece) throw new Error('Expected the third captured set piece')
  const thirdItem = {
    ...capturedRing,
    slug: thirdSetPiece.slug,
    name: thirdSetPiece.name,
    slot: thirdSetPiece.slot,
    minimum_level: thirdSetPiece.minimum_level,
    wiki_url: null,
  }
  const items = [capturedRing, capturedRunearm, thirdItem]
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const item = items.find((candidate) => path === `/v1/items/${candidate.slug}`)
    const response =
      path === '/v1/items'
        ? {
            total: 1,
            limit: 200,
            offset: 0,
            items: [
              {
                slug: capturedRing.slug,
                name: capturedRing.name,
                slot: capturedRing.slot,
                category: capturedRing.category,
                item_type: capturedRing.item_type,
                minimum_level: capturedRing.minimum_level,
                enhancement_bonus: capturedRing.enhancement_bonus,
                icon: capturedRing.icon,
                pack: null,
                is_raid: false,
                is_rare: false,
                is_legacy: capturedRing.is_legacy,
                matched: null,
              },
            ],
          }
        : path === `/v1/sets/${capturedSet.slug}`
          ? capturedSet
          : (item ?? [])
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })

  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto('/resources/items')
  const picker = page.locator('.resources-picker')
  const pane = page.getByRole('region', { name: 'Item details', exact: true })
  const breadcrumb = page.getByRole('navigation', { name: 'Detail breadcrumb', exact: true })
  await expect(picker.getByRole('row', { name: /Adversion/ })).toBeVisible()
  await picker.getByRole('row', { name: /Adversion/ }).click()
  await expect(pane.getByRole('heading', { name: capturedRing.name, exact: true })).toBeVisible()

  const openSetPiece = async (name: string): Promise<void> => {
    const setBand = pane
      .locator('.resources-effect-ledger .ledger-row--heading')
      .filter({ hasText: capturedSet.name })
    await page.mouse.move(0, 0)
    await setBand.hover()
    const setCard = page.getByRole('dialog').filter({ hasText: capturedSet.name })
    await expect(setCard).toBeVisible()
    await page.keyboard.press('Alt')
    await expect(setCard).toHaveClass(/hover-card--pinned/)
    await setCard.getByRole('button', { name, exact: false }).click()
    await expect(pane.getByRole('heading', { name, exact: true })).toBeVisible()
  }

  await openSetPiece(capturedRunearm.name)
  await openSetPiece(thirdSetPiece.name)
  await expect(breadcrumb.getByRole('button', { name: 'Back to items', exact: true })).toBeVisible()
  await expect(breadcrumb.getByRole('button', { name: capturedRing.name })).toBeVisible()
  await expect(breadcrumb.getByRole('button', { name: capturedRunearm.name })).toBeVisible()
  await expect(breadcrumb.getByText(thirdSetPiece.name, { exact: true })).toBeVisible()
  await expect(breadcrumb.getByRole('button', { name: thirdSetPiece.name })).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`/resources/items/${capturedRing.slug}$`))

  await page.setViewportSize({ width: 375, height: 800 })
  await expect(picker).toHaveCount(0)
  await expect(breadcrumb.getByRole('button', { name: capturedRing.name })).toBeVisible()
  await expect(breadcrumb.getByRole('button', { name: capturedRunearm.name })).toBeVisible()
  const currentCrumb = breadcrumb.getByText(thirdSetPiece.name, { exact: true })
  await expect(currentCrumb).toBeVisible()
  await expect(currentCrumb).toHaveAttribute('data-tip', thirdSetPiece.name)
  await page.evaluate(() => document.fonts.ready)
  expect(
    await breadcrumb
      .locator('.resources-detail-breadcrumb-link-wrap, .resources-detail-breadcrumb-current')
      .evaluateAll(
        (crumbs) => new Set(crumbs.map((crumb) => crumb.getBoundingClientRect().top)).size,
      ),
  ).toBeGreaterThan(1)
  await expect(currentCrumb).toHaveCSS('text-overflow', 'ellipsis')
  await expect
    .poll(() =>
      breadcrumb.evaluate((nav) =>
        [...nav.querySelectorAll('*')].every(
          (crumb) => crumb.getBoundingClientRect().right <= nav.getBoundingClientRect().right + 0.5,
        ),
      ),
    )
    .toBe(true)

  await page.getByRole('button', { name: 'Back one level', exact: true }).click()
  await expect(pane.getByRole('heading', { name: capturedRunearm.name, exact: true })).toBeVisible()
  await expect(breadcrumb.getByText(thirdSetPiece.name, { exact: true })).toHaveCount(0)
  await openSetPiece(thirdSetPiece.name)
  await page.goBack()
  await expect(page).toHaveURL(/\/resources\/items$/)
  await expect(picker).toBeVisible()
})

test('obtained-from rows keep source details left and quest metadata right at wide and narrow widths', async ({
  page,
}) => {
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const response =
      path === `/v1/items/${capturedNecklace.slug}`
        ? capturedNecklace
        : path === '/v1/items'
          ? { total: 0, limit: 200, offset: 0, items: [] }
          : []
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })

  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto(`/resources/items/${capturedNecklace.slug}`)
  const pane = page.getByRole('region', { name: 'Item details', exact: true })
  const questRow = pane
    .locator('.resources-item-source-row')
    .filter({ hasText: capturedNecklace.quests[0].name })
  const leftColumn = questRow.locator('.resources-item-source-name')
  const rightColumn = questRow.locator('.resources-item-source-right')
  const sourceRowGeometry = (
    row: Element,
  ): {
    rowRight: number
    leftRight: number
    leftTop: number
    leftBottom: number
    leftWidth: number
    rightLeft: number
    rightRight: number
    rightTop: number
  } => {
    const left = row.querySelector('.resources-item-source-name')
    const right = row.querySelector('.resources-item-source-right')
    if (!left || !right) throw new Error('Source row is missing a column')
    const rowBounds = row.getBoundingClientRect()
    const leftBounds = left.getBoundingClientRect()
    const rightBounds = right.getBoundingClientRect()
    return {
      rowRight: rowBounds.right,
      leftRight: leftBounds.right,
      leftTop: leftBounds.top,
      leftBottom: leftBounds.bottom,
      leftWidth: leftBounds.width,
      rightLeft: rightBounds.left,
      rightRight: rightBounds.right,
      rightTop: rightBounds.top,
    }
  }
  await expect(leftColumn.locator('.resources-item-source-title')).toHaveText(
    capturedNecklace.quests[0].name,
  )
  const capturedQuest = capturedNecklace.quests[0]
  if (capturedQuest.epic_level === null)
    throw new Error('Expected the captured quest to have an epic level')
  await expect(rightColumn.locator('.resources-item-source-level')).toHaveText(
    `Level ${capturedQuest.level} / ${capturedQuest.epic_level}`,
  )
  const wideGeometry = await questRow.evaluate(sourceRowGeometry)
  expect(wideGeometry.rightLeft).toBeGreaterThanOrEqual(wideGeometry.leftRight)
  expect(wideGeometry.rightTop).toBeGreaterThanOrEqual(wideGeometry.leftTop)
  expect(wideGeometry.rightTop).toBeLessThan(wideGeometry.leftBottom)

  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto(`/resources/items/${capturedNecklace.slug}`)
  await expect(
    pane.getByRole('heading', { name: capturedNecklace.name, exact: true }),
  ).toBeVisible()
  await expect(page.locator('.resources-picker')).toHaveCount(0)
  await expect(questRow).toBeVisible()
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  const narrowGeometry = await questRow.evaluate(sourceRowGeometry)
  expect(narrowGeometry.leftWidth).toBeGreaterThanOrEqual(120)
  expect(narrowGeometry.rightTop).toBeGreaterThanOrEqual(narrowGeometry.leftTop)
  expect(narrowGeometry.rightTop).toBeLessThan(narrowGeometry.leftBottom)
  expect(Math.abs(narrowGeometry.rightRight - narrowGeometry.rowRight)).toBeLessThan(1)
})

test('search keyboard navigation scrolls a virtualized result into view and opens its detail', async ({
  page,
}) => {
  const listItems = Array.from({ length: 120 }, (_, index) => ({
    slug: `test-${9000 + index}`,
    name: `Armor ${String(index + 1).padStart(3, '0')}`,
    slot: capturedArmor.slot,
    category: capturedArmor.category,
    item_type: capturedArmor.item_type,
    minimum_level: capturedArmor.minimum_level,
    enhancement_bonus: capturedArmor.enhancement_bonus,
    icon: capturedArmor.icon,
    pack: null,
    is_raid: false,
    is_rare: false,
    is_legacy: capturedArmor.is_legacy,
    matched: null,
  }))
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const response =
      path === '/v1/items'
        ? { total: listItems.length, limit: 200, offset: 0, items: listItems }
        : path === '/v1/items/test-9119'
          ? { ...capturedArmor, slug: 'test-9119', name: 'Armor 120' }
          : []
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })

  await page.goto('/resources/items')
  const search = page.getByRole('searchbox', { name: 'Search items', exact: true })
  const scrollBody = page.locator('.ledger-body')
  await expect(search).toBeVisible()
  await expect(scrollBody).not.toHaveAttribute('tabindex')
  await page.getByRole('columnheader', { name: 'Name', exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('row', { name: /Armor 001/ })).toBeFocused()
  await page.keyboard.press('PageDown')
  await expect(page.getByRole('row', { name: /Armor 001/ })).not.toBeFocused()
  await expect.poll(() => scrollBody.evaluate((body) => body.scrollTop)).toBeGreaterThan(0)
  await page.keyboard.press('/')
  await expect(search).toBeFocused()
  await page.keyboard.press('ArrowUp')
  const lastRow = page.getByRole('row', { name: /Armor 120/ })
  await expect(lastRow).toBeFocused()
  expect(await lastRow.evaluate((row) => getComputedStyle(row).boxShadow)).toBe('none')
  await expect(lastRow).toBeInViewport()
  await expect(search).not.toBeFocused()
  await expect(search).toHaveAttribute('aria-controls', (await scrollBody.getAttribute('id')) ?? '')
  await expect(search).not.toHaveAttribute('aria-activedescendant')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Alt')
  await expect(lastRow).toHaveAttribute('data-hover-card-pinned')
  await expect(page.getByRole('dialog')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(lastRow).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(lastRow).toBeFocused()
  await page.keyboard.press('/')
  await expect(search).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('row', { name: /Armor 001/ })).toBeFocused()
  await page.keyboard.press('/')
  await expect(search).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(lastRow).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/resources\/items\/test-9119$/)
  const title = page.getByRole('heading', { name: 'Armor 120', exact: true })
  await expect(title).toBeFocused()
  await expect(lastRow).toHaveClass(/ledger-row--selected/)
  const selectedRowStyle = await lastRow.evaluate((row) => {
    const rowStyle = getComputedStyle(row)
    const name = row.querySelector('.ledger-cell--primary')
    if (!name) throw new Error('Selected row has no name')
    const colorSample = document.createElement('span')
    colorSample.style.color = 'var(--text-accent)'
    colorSample.style.backgroundColor = 'var(--surface-selected)'
    row.append(colorSample)
    const accentColor = getComputedStyle(colorSample).color
    const activeFill = getComputedStyle(colorSample).backgroundColor
    colorSample.remove()
    return {
      boxShadow: rowStyle.boxShadow,
      backgroundColor: getComputedStyle(row, '::before').backgroundColor,
      activeFill,
      nameColor: getComputedStyle(name).color,
      accentColor,
      nameWeight: getComputedStyle(name).fontWeight,
    }
  })
  expect(selectedRowStyle.boxShadow).toBe('none')
  expect(selectedRowStyle.backgroundColor).toBe(selectedRowStyle.activeFill)
  expect(selectedRowStyle.nameColor).toBe(selectedRowStyle.accentColor)
  expect(selectedRowStyle.nameWeight).toBe('600')
  await expect(search).not.toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(lastRow).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/resources\/items$/)
  await page.keyboard.press('Enter')
  await expect(title).toBeFocused()
  await page.keyboard.press('/')
  await expect(search).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(search).toBeFocused()
})

test('item detail fact cells and columns render in pane and hover', async ({ page }) => {
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const response =
      path === `/v1/items/${capturedArmor.slug}`
        ? capturedArmor
        : path === '/v1/items'
          ? {
              total: 1,
              limit: 200,
              offset: 0,
              items: [
                {
                  slug: capturedArmor.slug,
                  name: capturedArmor.name,
                  slot: capturedArmor.slot,
                  category: capturedArmor.category,
                  item_type: capturedArmor.item_type,
                  minimum_level: capturedArmor.minimum_level,
                  enhancement_bonus: capturedArmor.enhancement_bonus,
                  icon: capturedArmor.icon,
                  pack: null,
                  is_raid: false,
                  is_rare: false,
                  is_legacy: capturedArmor.is_legacy,
                  matched: null,
                },
              ],
            }
          : path === '/v1/augments'
            ? { total: 0, limit: 200, offset: 0, augments: [] }
            : []
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })

  await page.goto(`/resources/items/${capturedArmor.slug}`)
  const detailPane = page.getByRole('region', { name: 'Item details', exact: true })
  const enhancementRow = detailPane.locator('.resources-effect-ledger .ledger-row').first()
  await expect(enhancementRow.locator('.resources-effect-name')).toHaveText('Enhancement Bonus')
  await expect(enhancementRow.locator('.resources-effect-type')).toHaveText('Enhancement')
  await expect(enhancementRow.locator('.resources-effect-value')).toHaveText(
    `+${capturedArmor.enhancement_bonus}`,
  )
  const grid = detailPane.locator('.detail-fact-grid')
  await expect(grid.locator('.detail-fact-grid__cell')).toHaveText([
    `Armor bonus${capturedArmor.armor.armor_bonus}`,
    `Max Dex bonus${capturedArmor.armor.max_dex_bonus}`,
  ])
  expect(
    await grid.evaluate((element) => {
      const style = getComputedStyle(element)
      return [style.display, style.columnGap, style.rowGap, style.padding]
    }),
  ).toEqual(['grid', '16px', '10px', '2px 0px 4px'])
  const moreButton = detailPane.getByRole('button', { name: 'More details', exact: true })
  expect(
    await moreButton.evaluate(
      (button) => button.closest('.fold__line')!.previousElementSibling?.className,
    ),
  ).toBe('detail-fact-grid')
  await moreButton.click()
  const extras = detailPane.locator('.detail-extras')
  await expect(extras.locator('.detail-extras__entry')).toHaveText([
    `Spell failure${capturedArmor.armor.arcane_spell_failure}%`,
    `Check penalty${capturedArmor.armor.armor_check_penalty}`,
    `Material${capturedArmor.material}`,
  ])
  expect(
    await detailPane
      .getByRole('button', { name: 'Show less', exact: true })
      .evaluate(
        (button) => button.closest('.fold__line')!.nextElementSibling?.firstElementChild?.className,
      ),
  ).toBe('detail-extras')
  expect(
    await extras.evaluate((element) => {
      const style = getComputedStyle(element)
      return [style.columnWidth, style.columnGap, style.marginTop, style.borderTopStyle]
    }),
  ).toEqual(['210px', '24px', '10px', 'none'])
  expect(
    await extras
      .locator('.detail-extras__entry')
      .first()
      .evaluate((entry) => {
        const style = getComputedStyle(entry)
        return [style.display, style.breakInside, style.alignItems, style.gap, style.padding]
      }),
  ).toEqual(['flex', 'avoid', 'baseline', '8px', '0px'])
  const itemRow = page.getByRole('row', { name: capturedArmor.name })
  await itemRow.hover()
  await itemRow.press('Alt')
  await expect(itemRow).toHaveAttribute('data-hover-card-pinned', '')
  const hoverCard = page.locator('[data-hover-card]')
  await expect(hoverCard).toBeFocused()
  expect(await hoverCard.evaluate((card) => getComputedStyle(card).outlineColor)).toBe(
    'rgba(0, 0, 0, 0)',
  )
  expect(await itemRow.evaluate((row) => getComputedStyle(row, '::after').content)).not.toBe('none')
  await expect(hoverCard.locator('.detail-fact-grid__cell')).toHaveText([
    `Armor bonus${capturedArmor.armor.armor_bonus}`,
    `Max Dex bonus${capturedArmor.armor.max_dex_bonus}`,
  ])
  await hoverCard.getByRole('button', { name: 'More details', exact: true }).click()
  await expect(hoverCard.locator('.detail-extras__entry')).toHaveText([
    `Spell failure${capturedArmor.armor.arcane_spell_failure}%`,
    `Check penalty${capturedArmor.armor.armor_check_penalty}`,
    `Material${capturedArmor.material}`,
  ])
})

test.describe('compact enchantment tables', () => {
  const linuxEnchantmentHeaderTextWidth = 83.6875
  const linuxEnhancementTypeTextWidth = 74
  const estimatedLinuxEnhancementCommaTextWidth = 78
  const estimatedLinuxDeterminationTextWidth = 76

  function textGeometry(element: Element): {
    scrollWidth: number
    clientWidth: number
    textWidth: number
    visibleWidth: number
    cellContentWidth: number
  } {
    const range = document.createRange()
    range.selectNodeContents(element)
    const cell = element.closest('[role="columnheader"], [role="cell"]')!
    const style = getComputedStyle(cell)
    return {
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      textWidth: range.getBoundingClientRect().width,
      visibleWidth: element.getBoundingClientRect().width,
      cellContentWidth:
        cell.getBoundingClientRect().width -
        parseFloat(style.borderLeftWidth) -
        parseFloat(style.borderRightWidth) -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight),
    }
  }

  async function expectTableToFitAfterResize(table: Locator, viewportWidth: number): Promise<void> {
    await expect(async () => {
      const [first, second] = await table.evaluate(async (element) => {
        const widths = (): { viewport: number; available: number; content: number } => ({
          viewport: window.innerWidth,
          available: element.clientWidth,
          content: element.scrollWidth,
        })
        await new Promise(requestAnimationFrame)
        const firstFrame = widths()
        await new Promise(requestAnimationFrame)
        return [firstFrame, widths()]
      })
      expect(second.viewport).toBe(viewportWidth)
      expect(second.available).toBeGreaterThanOrEqual(222)
      expect(second.content).toBeLessThanOrEqual(second.available)
      expect(second).toEqual(first)
    }).toPass({ timeout: 2000 })
  }

  async function expectEffectValueInsideCell(cell: Locator): Promise<void> {
    const geometry = await cell.evaluate((element) => {
      const style = getComputedStyle(element)
      const bounds = element.getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(element.querySelector('.resources-effect-value')!)
      const rects = [...range.getClientRects()]
      return {
        contentLeft:
          bounds.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft),
        contentRight:
          bounds.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight),
        textLeft: Math.min(...rects.map((rect) => rect.left)),
        textRight: Math.max(...rects.map((rect) => rect.right)),
        rectCount: rects.length,
      }
    })
    expect(geometry.rectCount).toBeGreaterThan(0)
    expect(geometry.textLeft).toBeGreaterThanOrEqual(geometry.contentLeft)
    expect(geometry.textRight).toBeLessThanOrEqual(geometry.contentRight)
  }

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    const effectSlugs = new Set(
      [
        ...capturedShadowArmor.effects,
        ...capturedEtherealBracers.effects,
        ...capturedRing.effects,
        ...capturedDocent.effects,
        ...capturedSet.tiers.flatMap((tier) => tier.effects),
      ].map((effect) => effect.effect.slug),
    )
    const effectDetailsBySlug = new Map([
      [
        capturedFalseLife.slug,
        {
          ...capturedFalseLife,
          items: { ...capturedFalseLife.items, items: [], limit: 0 },
          augments: { ...capturedFalseLife.augments, augments: [], limit: 0 },
          set_tiers: { ...capturedFalseLife.set_tiers, set_tiers: [], limit: 0 },
        },
      ],
    ])
    const captures = new Map<string, unknown>([
      ['/v1/items', capturedRingMatches],
      [`/v1/items/${capturedShadowArmor.slug}`, capturedShadowArmor],
      [`/v1/items/${capturedEtherealBracers.slug}`, capturedEtherealBracers],
      [`/v1/items/${capturedRing.slug}`, capturedRing],
      [`/v1/sets/${capturedSet.slug}`, capturedSet],
    ])
    await page.route('**/v1/**', async (route) => {
      const url = new URL(route.request().url())
      if (url.pathname === '/v1/effects' || url.pathname.startsWith('/v1/effects/')) {
        const isEffectBatch = url.pathname === '/v1/effects'
        const effectSlug = isEffectBatch
          ? (url.searchParams.get('slug') ?? '')
          : url.pathname.slice('/v1/effects/'.length)
        expect(effectSlugs.has(effectSlug), `Unexpected API request: ${url.href}`).toBe(true)
        expect([...url.searchParams.entries()].sort(), url.href).toEqual(
          [
            ['augments_limit', '0'],
            ['items_limit', '0'],
            ['set_tiers_limit', '0'],
            ...(isEffectBatch
              ? [
                  ['limit', '50'],
                  ['slug', effectSlug],
                  ['view', 'full'],
                ]
              : []),
          ].sort(),
        )
        const detail = effectDetailsBySlug.get(effectSlug)
        if (isEffectBatch) {
          await route.fulfill({
            json: { effects: detail ? [detail] : [], total: detail ? 1 : 0, limit: 50, offset: 0 },
          })
        } else {
          await route.fulfill(
            detail ? { json: detail } : capturedAnswer('src/lib/api/fixtures/missing-item.json'),
          )
        }
        return
      }
      let response = captures.get(url.pathname)
      if (url.searchParams.has('view')) {
        expect(['/v1/items', '/v1/sets'], `Unexpected API request: ${url.href}`).toContain(
          url.pathname,
        )
        const isItemBatch = url.pathname === '/v1/items'
        const detail = isItemBatch ? capturedRing : capturedSet
        expect([...url.searchParams.entries()].sort(), url.href).toEqual([
          ['limit', '50'],
          ['slug', detail.slug],
          ['view', 'full'],
        ])
        response = {
          [isItemBatch ? 'items' : 'sets']: [detail],
          total: 1,
          limit: 50,
          offset: 0,
        }
      }
      expect(response, `Unexpected API request: ${url.href}`).toBeDefined()
      await route.fulfill({ json: response })
    })
  })

  test('keeps the pane Value column and Enhancement word inside the table at 375px', async ({
    page,
  }) => {
    await page.goto(`/resources/items/${capturedShadowArmor.slug}`)
    const table = page.locator('.resources-detail-pane .resources-effect-ledger .ledger-table')
    const enhancementRow = table.getByRole('row').filter({
      has: page.getByText('Enhancement Bonus', { exact: true }),
    })
    const valueCell = enhancementRow.getByRole('cell', {
      name: `+${capturedShadowArmor.enhancement_bonus}`,
      exact: true,
    })
    await expect(valueCell).toBeVisible()
    await page.evaluate(() => document.fonts.ready)

    for (const width of [480, 800]) {
      await page.setViewportSize({ width, height: 800 })
      await expect(table.getByRole('columnheader', { name: 'Enchantment', exact: true })).toHaveCSS(
        'min-width',
        '120px',
      )
      await expect(table.getByRole('columnheader', { name: 'Type', exact: true })).toHaveCSS(
        'flex-basis',
        width === 480 ? '90px' : '120px',
      )
      await expect(table.getByRole('columnheader', { name: 'Value', exact: true })).toHaveCSS(
        'flex-basis',
        width === 480 ? '90px' : '128px',
      )
    }

    await page.setViewportSize({ width: 375, height: 800 })
    await expectTableToFitAfterResize(table, 375)
    const tableRight = await table.evaluate((element) => element.getBoundingClientRect().right)
    const valueHeader = table.getByRole('columnheader', { name: 'Value', exact: true })
    for (const cell of [valueHeader, valueCell]) {
      expect(
        await cell.evaluate((element) => element.getBoundingClientRect().right),
      ).toBeLessThanOrEqual(tableRight)
    }
    const enhancementWord = await enhancementRow
      .locator('.resources-effect-name .resources-hover-anchor')
      .evaluate((name) => {
        const range = document.createRange()
        range.setStart(name.firstChild!, 0)
        range.setEnd(name.firstChild!, 'Enhancement'.length)
        return {
          text: range.toString(),
          lineCount: new Set([...range.getClientRects()].map((rect) => rect.top)).size,
        }
      })
    expect(enhancementWord).toEqual({ text: 'Enhancement', lineCount: 1 })
  })

  test('keeps header labels and sort arrows inside their columns at 360px, 375px and normal widths', async ({
    page,
  }) => {
    await page.goto(`/resources/items/${capturedShadowArmor.slug}`)
    const table = page.locator('.resources-detail-pane .resources-effect-ledger .ledger-table')
    const headers = table.getByRole('columnheader')
    await expect(headers).toHaveCount(2)
    await page.evaluate(() => document.fonts.ready)

    for (const label of await headers.locator('.ledger-header-label__text').all()) {
      const geometry = await label.evaluate(textGeometry)
      expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth)
      expect(geometry.textWidth).toBeLessThanOrEqual(geometry.visibleWidth)
    }

    const uncapturedEffect = capturedShadowArmor.effects[0]
    const missingDetail = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/v1/effects/${uncapturedEffect.effect.slug}`,
    )
    await table
      .getByRole('row')
      .filter({ hasText: uncapturedEffect.name })
      .locator('.resources-hover-anchor')
      .hover()
    expect((await missingDetail).status()).toBe(404)
    const effectCard = page.locator('.hover-card[data-kind="enchantment"]')
    await expect(effectCard).toBeVisible()
    await page.mouse.move(0, 0)
    await expect(effectCard).toBeHidden()

    for (const width of [360, 375, 480, 800]) {
      await page.setViewportSize({ width, height: 800 })
      await expect(headers.first()).toHaveCSS('min-width', width < 480 ? '96px' : '120px')
      await expect(headers).toHaveCount(width < 480 ? 2 : 3)
      await expectTableToFitAfterResize(table, width)

      for (const header of await headers.all()) {
        await header.click()
        await expect(header).toHaveAttribute('aria-sort', /^(ascending|descending)$/)
        const label = header.locator('.ledger-header-label__text')
        const arrow = header.locator('.ledger-header-label > svg')
        await expect(label).toHaveCSS('overflow', 'hidden')
        await expect(label).toHaveCSS('text-overflow', 'ellipsis')
        await expect(arrow).toBeVisible()
        await expect(arrow).toHaveCSS('width', '11px')
        const geometry = await header.evaluate((element) => {
          const style = getComputedStyle(element)
          const bounds = element.getBoundingClientRect()
          const text = element.querySelector<HTMLElement>('.ledger-header-label__text')!
          const labelBounds = text.getBoundingClientRect()
          const arrowBounds = element.querySelector('svg')!.getBoundingClientRect()
          return {
            contentLeft:
              bounds.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft),
            contentRight:
              bounds.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight),
            labelLeft: labelBounds.left,
            labelRight: labelBounds.right,
            labelOverflow: text.scrollWidth - text.clientWidth,
            arrowLeft: arrowBounds.left,
            arrowRight: arrowBounds.right,
          }
        })
        expect(geometry.labelLeft).toBeGreaterThanOrEqual(geometry.contentLeft)
        expect(geometry.labelRight).toBeLessThanOrEqual(geometry.arrowLeft)
        expect(geometry.arrowRight).toBeLessThanOrEqual(geometry.contentRight)
        if (width >= 480) expect(geometry.labelOverflow).toBeLessThanOrEqual(0)
      }
    }
  })

  test('fits every Type label and Linux width bound in compact and stacked layouts', async ({
    page,
  }) => {
    await page.goto(`/resources/items/${capturedShadowArmor.slug}`)
    const table = page.locator('.resources-detail-pane .resources-effect-ledger .ledger-table')
    const enchantmentLabel = table
      .getByRole('columnheader', { name: 'Enchantment', exact: true })
      .locator('.ledger-header-label__text')
    await expect(enchantmentLabel).toBeVisible()
    await page.evaluate(() => document.fonts.ready)

    for (const width of [360, 375, 480]) {
      await page.setViewportSize({ width, height: 800 })
      await expect(table.getByRole('columnheader')).toHaveCount(width < 480 ? 2 : 3)
      await expectTableToFitAfterResize(table, width)
      await table.getByRole('columnheader', { name: 'Enchantment', exact: true }).click()
      const headerGeometry = await enchantmentLabel.evaluate(textGeometry)
      expect
        .soft(linuxEnchantmentHeaderTextWidth + 15 + 1)
        .toBeLessThanOrEqual(headerGeometry.cellContentWidth)
      const typeLabels = table.locator('.resources-effect-type')
      expect(await typeLabels.count()).toBeGreaterThan(0)
      for (const label of await typeLabels.all()) {
        const geometry = await label.evaluate(textGeometry)
        expect.soft(geometry.textWidth).toBeLessThanOrEqual(geometry.cellContentWidth)
        for (const textWidth of [
          linuxEnhancementTypeTextWidth,
          estimatedLinuxEnhancementCommaTextWidth,
          estimatedLinuxDeterminationTextWidth,
        ])
          expect.soft(textWidth).toBeLessThanOrEqual(geometry.cellContentWidth)
      }
    }
  })

  test('detects a header label overflowing its narrowed cell', async ({ page }) => {
    await page.goto(`/resources/items/${capturedShadowArmor.slug}`)
    const header = page
      .locator('.resources-detail-pane .resources-effect-ledger')
      .getByRole('columnheader', { name: 'Enchantment', exact: true })
    const label = header.locator('.ledger-header-label__text')
    await expect(label).toBeVisible()
    await page.evaluate(() => document.fonts.ready)

    const originalGeometry = await label.evaluate(textGeometry)
    expect(originalGeometry.textWidth).toBeLessThanOrEqual(originalGeometry.visibleWidth)
    await header.evaluate((element, textWidth) => {
      const style = getComputedStyle(element)
      const width =
        textWidth +
        parseFloat(style.paddingLeft) +
        parseFloat(style.paddingRight) +
        parseFloat(style.borderLeftWidth) +
        parseFloat(style.borderRightWidth) -
        2
      element.style.minWidth = '0'
      element.style.flex = `0 0 ${width}px`
    }, originalGeometry.textWidth)
    const geometry = await label.evaluate(textGeometry)
    expect(geometry.textWidth).toBeGreaterThan(geometry.visibleWidth)
  })

  test('wraps compound values without clipping their cell at 375px', async ({ page }) => {
    const compoundEffect = capturedEtherealBracers.effects.find((effect) => effect.value2 !== null)!
    const compoundValue = `+${compoundEffect.value} / +${compoundEffect.value2}`
    await page.goto(`/resources/items/${capturedEtherealBracers.slug}`)
    const table = page.locator('.resources-detail-pane .resources-effect-ledger .ledger-table')
    const valueCell = table.getByRole('cell', { name: compoundValue, exact: true })
    await expect(valueCell).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    expect(
      await table.evaluate((element) => element.scrollWidth - element.clientWidth),
    ).toBeLessThanOrEqual(0)
    expect(
      await valueCell.evaluate((element) => element.scrollWidth - element.clientWidth),
    ).toBeLessThanOrEqual(0)
    await expectEffectValueInsideCell(valueCell)
  })

  test('keeps a three-digit calculated value and its marker inside the cell at 375px', async ({
    page,
  }) => {
    const calculatedEffect = capturedDocent.effects.find((effect) =>
      effect.bonuses.some((bonus) => bonus.amount_source !== 'owner' || bonus.scale !== 1),
    )!
    const threeDigitValue = 200
    const item = {
      ...capturedDocent,
      effects: capturedDocent.effects.map((effect) =>
        effect === calculatedEffect ? { ...effect, value: threeDigitValue } : effect,
      ),
    }
    await page.route(`**/v1/items/${item.slug}`, (route) => route.fulfill({ json: item }))
    await page.goto(`/resources/items/${item.slug}`)
    const table = page.locator('.resources-detail-pane .resources-effect-ledger .ledger-table')
    const calculatedRow = table.getByRole('row').filter({
      has: page.getByText(calculatedEffect.name, { exact: true }),
    })
    const valueCell = calculatedRow.getByRole('cell').filter({
      has: page.locator('.resources-effect-value'),
    })
    await expect(valueCell.locator('.resources-effect-value')).toHaveText(`+${threeDigitValue}≈`)
    await expect(valueCell.getByLabel('Calculated', { exact: true })).toBeVisible()
    const effectBatch = page.waitForResponse((response) => {
      const url = new URL(response.url())
      return (
        url.pathname === '/v1/effects' &&
        url.searchParams.get('slug') === calculatedEffect.effect.slug
      )
    })
    await calculatedRow.locator('.resources-hover-anchor').hover()
    expect((await effectBatch).status()).toBe(200)
    const effectCard = page.locator('.hover-card[data-kind="enchantment"]')
    await expect(effectCard).toBeVisible()
    await page.mouse.move(0, 0)
    await expect(effectCard).toBeHidden()
    await expect(valueCell.locator('.resources-effect-value')).toHaveText(`+${threeDigitValue}≈`)
    await page.evaluate(() => document.fonts.ready)
    expect(
      await table.evaluate((element) => element.scrollWidth - element.clientWidth),
    ).toBeLessThanOrEqual(0)
    await expectEffectValueInsideCell(valueCell)
  })

  const sweptWidths = Array.from({ length: 55 }, (_, index) => 360 + index * 20)
  const widthsWithRailBesideContent = sweptWidths.filter((width) => width >= 600)

  async function cardLayoutIssues(card: Locator): Promise<string[]> {
    const [overflowIssues, lines] = await Promise.all([
      card.evaluate(auditDetailOverflow),
      card.locator(linedSectionSelector).evaluateAll(auditDetailLines),
    ])
    return [...overflowIssues, ...lines.issues]
  }

  for (const item of [capturedEtherealBracers, capturedGreensteel, capturedLongQuestGem])
    for (const rail of [
      { state: 'open', widths: widthsWithRailBesideContent, className: /expanded/ },
      { state: 'closed', widths: [...sweptWidths].reverse(), className: /^((?!expanded).)*$/ },
    ])
      test(`${item.name} keeps every value whole and on its line from ${Math.min(...rail.widths)}px to 1440px with the rail ${rail.state}`, async ({
        page,
      }) => {
        const choice = capturedTierOne.augments.find((augment) => augment.crafting.length > 1)!
        const slot = capturedGreensteel.crafting_slots.find((slot) =>
          choice.slots.some(({ slug }) => slug === slot.slot_type.slug),
        )!
        for (const [path, response] of [
          [`/v1/items/${capturedGreensteel.slug}`, capturedGreensteel],
          [`/v1/items/${capturedLongQuestGem.slug}`, capturedLongQuestGem],
          [`/v1/crafting-systems/${slot.crafting_system!.slug}/augments`, capturedTierOne],
        ] as const)
          await page.route(`**${path}*`, (route) => route.fulfill({ json: response }))
        await page.setViewportSize({ width: rail.widths[0], height: 800 })
        await page.goto(`/resources/items/${item.slug}`)
        const card = page.locator('.resources-detail-pane .detail-card')
        const sections = card.locator(linedSectionSelector)
        await expect(sections.first()).toBeVisible()
        if (item === capturedGreensteel) {
          await card.locator(`[data-row-key="socket-${slot.sort_order}"]`).click()
          await page
            .locator('.resources-socket-choice')
            .filter({ has: page.getByText(choice.name, { exact: true }) })
            .click()
          await expect(card.locator('.resources-recipe-button')).toHaveCount(1)
          await page.mouse.move(0, 0)
        }
        await toggleEvery(sections.locator(foldedControlSelector))
        await page.locator('.nav-bar-collapse-btn').press('Enter')
        await page.evaluate(() => document.fonts.ready)
        const typeColumnMinWidths = new Set<string>()
        for (const width of rail.widths) {
          await page.setViewportSize({ width, height: 800 })
          await expect(page.locator('.app-nav-bar')).toHaveClass(rail.className)
          await expect
            .poll(() => cardLayoutIssues(card), { message: `${width}px`, intervals: [20] })
            .toEqual([])
          const typeColumnBesideList = await card.evaluate((element) => {
            const isBesideList = document.querySelector('.resources-picker') !== null
            const typeHeading = element.querySelectorAll('.ledger-header-cell')[1]
            return isBesideList ? getComputedStyle(typeHeading).minWidth : null
          })
          if (typeColumnBesideList) typeColumnMinWidths.add(typeColumnBesideList)
        }
        expect([...typeColumnMinWidths]).toEqual(['120px'])
      })

  test('a pinned item card keeps every value whole and on its line from 360px to 1440px', async ({
    page,
  }) => {
    await page.goto('/resources/items')
    await page.getByRole('row', { name: new RegExp(capturedRing.name) }).hover()
    const card = page.locator('.hover-card[data-kind="item"]')
    await expect(card).toBeVisible()
    await page.keyboard.press('Alt')
    await expect(card).toHaveClass(/hover-card--pinned/)
    await toggleEvery(card.locator(linedSectionSelector).locator(foldedControlSelector))
    await page.evaluate(() => document.fonts.ready)
    for (const width of sweptWidths) {
      await page.setViewportSize({ width, height: 800 })
      await expect
        .poll(() => cardLayoutIssues(card.locator('.detail-card')), {
          message: `${width}px`,
          intervals: [20],
        })
        .toEqual([])
    }
  })

  test('keeps an expanded hover-card set band inside its table at 375px', async ({ page }) => {
    await page.goto('/resources/items')
    const itemRow = page.getByRole('row', { name: new RegExp(capturedRing.name) })
    await itemRow.hover()
    const card = page.locator('.hover-card[data-kind="item"]')
    await expect(card).toBeVisible()
    await page.keyboard.press('Alt')
    await expect(card).toHaveClass(/hover-card--pinned/)
    const table = card.locator('.resources-effect-ledger .ledger-table')
    const setBand = table.locator(`[data-row-key="set-${capturedSet.slug}"]`)
    await expect(setBand).toHaveAttribute('aria-expanded', 'false')
    await setBand.click()
    await expect(setBand).toHaveAttribute('aria-expanded', 'true')
    for (const tier of capturedSet.tiers) {
      await expect(
        table.locator(`[data-row-key="set-${capturedSet.slug}-tier-${tier.equipped_count}"]`),
      ).toBeVisible()
    }
    await page.evaluate(() => document.fonts.ready)
    for (const overflow of await table.evaluateAll((tables) =>
      tables.map((element) => element.scrollWidth - element.clientWidth),
    ))
      expect(overflow).toBeLessThanOrEqual(0)
  })
})

test("Legendary Bracers of the Demon's Consort keeps its set in the folded enchantment band in the pane and pinned card", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route('**/v1/items?*', (route) => {
    const isBatch = new URL(route.request().url()).searchParams.get('view') === 'full'
    return route.fulfill({
      json: {
        total: 1,
        limit: 200,
        offset: 0,
        items: [isBatch ? capturedLegacyItem : listedItem(capturedLegacyItem)],
      },
    })
  })
  await page.goto('/resources/items/legendary-bracers-of-the-demons-consort')
  const pane = page.getByRole('region', { name: 'Item details', exact: true })
  await expect(
    pane.getByRole('heading', {
      name: "Legendary Bracers of the Demon's Consort",
      exact: true,
    }),
  ).toBeVisible()
  await expect(pane.locator('.detail-card__fact .section-label')).toHaveText(['ML', 'Gear slot'])
  const paneSetBand = pane.locator('.resources-effect-ledger .ledger-row--heading')
  await expect(paneSetBand).toBeVisible()
  await expect(paneSetBand).toHaveAttribute('aria-expanded', 'false')
  await expect(paneSetBand).toContainText(/set/i)
  await expect(paneSetBand).toContainText(/\d+ bonuses/)
  await expect(
    pane.locator('.resources-effect-ledger .ledger-row--subheading[data-row-key^="set-"]'),
  ).toHaveCount(0)

  await page
    .getByRole('searchbox', { name: 'Search items', exact: true })
    .fill("Legendary Bracers of the Demon's Consort")
  const itemRow = page.getByRole('row', { name: /Legendary Bracers of the Demon's Consort/ })
  await itemRow.hover()
  const card = page.locator('.hover-card[data-kind="item"]')
  await expect(card).toBeVisible()
  await itemRow.press('Alt')
  await expect(card).toHaveClass(/hover-card--pinned/)
  const enchantments = card.locator('[data-section-key="enchantments"]')
  const cardSetBand = enchantments.locator('.resources-effect-ledger .ledger-row--heading')
  await expect(cardSetBand).toBeVisible()
  await expect(cardSetBand).toHaveAttribute('aria-expanded', 'false')
  expect(
    await enchantments
      .locator(
        '.ledger-row:not([data-row-key^="socket-"], .ledger-row--heading, .ledger-row--subheading)',
      )
      .count(),
  ).toBeLessThanOrEqual(5)
  await cardSetBand.click()
  await expect(cardSetBand).toHaveAttribute('aria-expanded', 'true')
  await cardSetBand.focus()
  await page.keyboard.press('Space')
  await expect(cardSetBand).toHaveAttribute('aria-expanded', 'false')
})

test('set band heights and socket rows preserve the item detail structure', async ({ page }) => {
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const response =
      path === `/v1/items/${capturedRing.slug}`
        ? capturedRing
        : path === `/v1/sets/${capturedSet.slug}`
          ? capturedSet
          : path === '/v1/items'
            ? {
                total: 1,
                limit: 200,
                offset: 0,
                items: [
                  {
                    slug: capturedRing.slug,
                    name: capturedRing.name,
                    slot: capturedRing.slot,
                    category: capturedRing.category,
                    item_type: capturedRing.item_type,
                    minimum_level: capturedRing.minimum_level,
                    enhancement_bonus: capturedRing.enhancement_bonus,
                    icon: capturedRing.icon,
                    pack: null,
                    is_raid: false,
                    is_rare: false,
                    is_legacy: capturedRing.is_legacy,
                    matched: null,
                  },
                ],
              }
            : path === '/v1/augments'
              ? { total: 0, limit: 200, offset: 0, augments: [] }
              : []
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })

  await page.goto(`/resources/items/${capturedRing.slug}`)
  const detailPane = page.getByRole('region', { name: 'Item details', exact: true })
  const setHeading = detailPane.locator('.resources-effect-ledger .ledger-row--heading')
  const tierEyebrow = detailPane.locator(
    '.resources-effect-ledger .ledger-row--subheading[data-row-key^="set-"]',
  )
  await expect(setHeading).toHaveAttribute('aria-expanded', 'false')
  await expect(setHeading).toContainText(
    `${capturedSet.tiers.reduce((count, tier) => count + tier.effects.length, 0)} bonuses`,
  )
  await expect(tierEyebrow).toHaveCount(0)
  await setHeading.click()
  await page.mouse.move(0, 0)
  await expect(setHeading).toHaveAttribute('aria-expanded', 'true')
  await expect(tierEyebrow).toHaveText(`${capturedSet.tiers[0].equipped_count} pieces`)
  await page.evaluate(() => document.fonts.ready)
  expect((await setHeading.boundingBox())?.height).toBe(34)
  expect((await tierEyebrow.boundingBox())?.height).toBe(24)
  const effectBody = detailPane.locator('.resources-effect-ledger .ledger-plain-body')
  await expect(effectBody).not.toHaveAttribute('tabindex')
  await detailPane.locator('.resources-effect-ledger .ledger-header-cell').first().focus()
  await page.keyboard.press('Tab')
  await expect(setHeading).toBeFocused()
  await page.keyboard.press('End')
  const tierBonus = detailPane.locator('.resources-effect-ledger .ledger-row').last()
  await expect(tierBonus).toBeFocused()
  await expect(tierEyebrow).not.toBeFocused()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Alt')
  await expect(tierBonus).toHaveAttribute('data-hover-card-pinned')
  await page.keyboard.press('Escape')
  await expect(tierBonus).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`/resources/items/${capturedRing.slug}$`))
  await detailPane.locator('.resources-effect-ledger .ledger-header-cell').first().focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('End')
  await expect(tierBonus).toBeFocused()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tierBonus).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`/resources/items/${capturedRing.slug}$`))
  const header = detailPane.locator('.detail-card__header')
  const facts = header.locator('.detail-card__facts')
  const socket = detailPane.locator(
    '[data-section-key="enchantments"] .augment-slot-symbol--yellow',
  )
  await expect(socket).toBeVisible()
  const symbolStyle = await socket.evaluate((symbol) => {
    const style = getComputedStyle(symbol)
    return { width: style.width, height: style.height, clipPath: style.clipPath }
  })
  expect(Number.parseFloat(symbolStyle.width)).toBe(26)
  expect(Number.parseFloat(symbolStyle.height)).toBeCloseTo(22.52, 1)
  expect(symbolStyle.clipPath.replaceAll('0px', '0')).toBe(
    'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)',
  )
  await expect(facts.locator('.detail-card__fact .section-label')).toHaveText(['ML', 'Gear slot'])
  const factValueStyles = (grid: Element): Array<{ fontSize: string; fontWeight: string }> =>
    Array.from(grid.querySelectorAll('.detail-card__fact')).map((fact) => {
      const value =
        fact.querySelector('.augment-slot-symbol, .num, .resources-hover-anchor') ??
        fact.lastElementChild!
      const style = getComputedStyle(value)
      return { fontSize: style.fontSize, fontWeight: style.fontWeight }
    })
  expect(await facts.evaluate(factValueStyles)).toEqual([
    ...Array(2).fill({ fontSize: '15px', fontWeight: '600' }),
  ])
  expect(await facts.evaluate((row) => getComputedStyle(row).columnGap)).toBe('28px')
  expect(await facts.evaluate((row) => getComputedStyle(row).rowGap)).toBe('10px')
  await page.getByRole('row', { name: /Adversion/ }).hover()
  const hoverCard = page.locator('[data-hover-card]')
  await expect(hoverCard.locator('.detail-card__header .detail-card__facts')).toBeVisible()
  await expect(
    hoverCard.locator('[data-section-key="enchantments"] .augment-slot-symbol'),
  ).toBeVisible()
  expect(await hoverCard.locator('.detail-card__facts').evaluate(factValueStyles)).toEqual([
    ...Array(2).fill({ fontSize: '12.5px', fontWeight: '600' }),
  ])
  await page.keyboard.press('Escape')
  await expect(hoverCard).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`/resources/items/${capturedRing.slug}$`))
  await page.mouse.move(0, 0)
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto(`/resources/items/${capturedRing.slug}`)
  await expect(facts).toBeVisible()
  await expect(page.locator('.resources-picker')).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
  const mobileLayout = await page.evaluate(() => {
    const titleBar = document.querySelector<HTMLElement>(
      '.resources-detail-pane .detail-card__header',
    )!
    const headerBox = titleBar.getBoundingClientRect()
    return {
      headerLeft: headerBox.left,
      headerRight: headerBox.right,
      viewportWidth: window.innerWidth,
      facts: Array.from(titleBar.querySelectorAll<HTMLElement>('.detail-card__fact')).map(
        (fact) => {
          const box = fact.getBoundingClientRect()
          return { offsetTop: fact.offsetTop, left: box.left, right: box.right }
        },
      ),
    }
  })
  expect(mobileLayout.headerRight).toBeLessThanOrEqual(mobileLayout.viewportWidth)
  expect(
    mobileLayout.facts.every(
      (fact) => fact.left >= mobileLayout.headerLeft && fact.right <= mobileLayout.headerRight,
    ),
  ).toBe(true)
})

test('the detail pane displays the item name once beside the list and takes over at 375px', async ({
  page,
}) => {
  const dataRequests: string[] = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/v1/')) dataRequests.push(path)
  })
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const response =
      path === `/v1/items/${capturedArmor.slug}`
        ? capturedArmor
        : path === '/v1/items'
          ? {
              total: 1,
              limit: 200,
              offset: 0,
              items: [
                {
                  slug: capturedArmor.slug,
                  name: capturedArmor.name,
                  slot: capturedArmor.slot,
                  category: capturedArmor.category,
                  item_type: capturedArmor.item_type,
                  minimum_level: capturedArmor.minimum_level,
                  enhancement_bonus: capturedArmor.enhancement_bonus,
                  icon: capturedArmor.icon,
                  pack: null,
                  is_raid: false,
                  is_rare: false,
                  is_legacy: capturedArmor.is_legacy,
                  matched: null,
                },
              ],
            }
          : []
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })
  await page.goto(`/resources/items/${capturedArmor.slug}`)
  const detailPane = page.getByRole('region', { name: 'Item details', exact: true })
  await expect(
    detailPane.getByRole('heading', { name: capturedArmor.name, exact: true }),
  ).toBeVisible()
  await expect(detailPane.locator('.detail-card__name')).toHaveText(capturedArmor.name)
  expect(dataRequests.sort()).toEqual(['/v1/items', `/v1/items/${capturedArmor.slug}`])
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const picker = page.locator('.resources-picker')
  const desktopPicker = await picker.boundingBox()
  const desktopPane = await detailPane.boundingBox()
  expect(desktopPicker).not.toBeNull()
  expect(desktopPane).not.toBeNull()
  expect((desktopPane?.x ?? 0) > (desktopPicker?.x ?? 0)).toBe(true)
  const itemRow = page.getByRole('row', { name: capturedArmor.name })
  await itemRow.hover()
  const hoverCard = page.locator('[data-hover-card]')
  await expect(hoverCard).toBeVisible()
  await expect(hoverCard.locator('.detail-card__header .detail-card__facts')).toBeVisible()
  await expect(
    hoverCard.locator('[data-section-key="enchantments"] .resources-socket-name'),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(hoverCard).toBeVisible()
  await page.mouse.move(0, 0)
  await expect(page.locator('[data-hover-card]')).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`/resources/items/${capturedArmor.slug}$`))
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(new RegExp(`/resources/items/${capturedArmor.slug}$`))
  await page.getByRole('button', { name: 'Back to items', exact: true }).click()
  await expect(page).toHaveURL(/\/resources\/items$/)
  await expect(itemRow).toBeFocused()
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto(`/resources/items/${capturedArmor.slug}`)
  await expect(
    detailPane.getByRole('heading', { name: capturedArmor.name, exact: true }),
  ).toBeVisible()
  await expect(picker).toHaveCount(0)
  await expect(detailPane).toBeInViewport()
  await expect(detailPane.locator('.detail-card__header .detail-card__facts')).toBeInViewport()
  await expect(
    detailPane.locator('[data-section-key="enchantments"] .resources-socket-name'),
  ).toBeVisible()
  const mobileName = await detailPane.locator('.detail-card__name').boundingBox()
  const mobileActions = await detailPane.locator('.detail-card__actions').boundingBox()
  expect((mobileActions?.y ?? 0) >= (mobileName?.y ?? 0) + (mobileName?.height ?? 0)).toBe(true)
  await page.getByRole('button', { name: 'Back to items', exact: true }).click()
  await expect(picker).toBeVisible()
  await expect(detailPane).toHaveCount(0)
  await page.getByRole('row', { name: capturedArmor.name }).click()
  await expect(detailPane).toBeVisible()
  await page.goBack()
  await expect(picker).toBeVisible()
  await expect(detailPane).toHaveCount(0)
  await expect(page.getByRole('row', { name: capturedArmor.name })).toBeFocused()
  await page.getByRole('row', { name: capturedArmor.name }).click()
  await expect(detailPane).toBeVisible()
  await page.getByRole('button', { name: 'Back to items', exact: true }).click()
  await expect(picker).toBeVisible()
  await expect(page.getByRole('row', { name: capturedArmor.name })).toBeFocused()
  await page.goForward()
  await expect(detailPane).toBeVisible()
})

test('pinned item cards keep one fact row, three weapon stat columns, and expandable rows', async ({
  page,
}) => {
  const consoleErrors = recordConsoleErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  const items = pinnedItemFixtures
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const item = items.find((candidate) => path === `/v1/items/${candidate.slug}`)
    const response =
      item ??
      (path === '/v1/items'
        ? {
            total: items.length,
            limit: 200,
            offset: 0,
            items: items.map((candidate) => ({
              slug: candidate.slug,
              name: candidate.name,
              slot: candidate.slot,
              category: candidate.category,
              item_type: candidate.item_type,
              minimum_level: candidate.minimum_level,
              enhancement_bonus: candidate.enhancement_bonus,
              icon: candidate.icon,
              pack: null,
              is_raid: false,
              is_rare: false,
              is_legacy: candidate.is_legacy,
              matched: null,
            })),
          }
        : path === '/v1/augments'
          ? { total: 0, limit: 200, offset: 0, augments: [] }
          : [])
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })
  await page.goto('/resources/items/test-9001')
  await page.getByRole('row', { name: /Three Socket Armor/ }).hover()
  const armorCard = page.locator('.hover-card[data-kind="item"]')
  await expect(armorCard).toBeVisible()
  await page.keyboard.press('Alt')
  await expect(armorCard).toHaveClass(/hover-card--pinned/)
  const armorKicker = await armorCard
    .locator('.detail-card__kicker-row .section-label')
    .boundingBox()
  const armorPinStatus = await armorCard.locator('.hover-card__pin-status').boundingBox()
  expect(armorKicker).not.toBeNull()
  expect(armorPinStatus).not.toBeNull()
  expect(armorKicker!.x + armorKicker!.width).toBeLessThanOrEqual(armorPinStatus!.x)
  const factTops = await armorCard
    .locator('.detail-card__fact')
    .evaluateAll((facts) => facts.map((fact) => Math.round(fact.getBoundingClientRect().top)))
  expect(new Set(factTops).size).toBe(1)
  const sourceRow = armorCard.locator('.resources-item-source-row').first()
  await expect(sourceRow).toBeVisible()
  const sourcePositions = await sourceRow.evaluate((row) => {
    const rowBounds = row.getBoundingClientRect()
    const rowStyle = getComputedStyle(row)
    const inlineStart =
      Number.parseFloat(rowStyle.borderLeftWidth) + Number.parseFloat(rowStyle.paddingLeft)
    const inlineEnd =
      Number.parseFloat(rowStyle.borderRightWidth) + Number.parseFloat(rowStyle.paddingRight)
    const name = row.firstElementChild!.getBoundingClientRect()
    const details = row.lastElementChild!.getBoundingClientRect()
    return {
      contentLeft: rowBounds.left + inlineStart,
      contentWidth: rowBounds.width - inlineStart - inlineEnd,
      nameLeft: name.left,
      nameWidth: name.width,
      nameBottom: name.bottom,
      detailsLeft: details.left,
      detailsTop: details.top,
    }
  })
  expect(Math.abs(sourcePositions.nameWidth - sourcePositions.contentWidth)).toBeLessThanOrEqual(1)
  expect(Math.abs(sourcePositions.nameLeft - sourcePositions.contentLeft)).toBeLessThanOrEqual(1)
  expect(Math.abs(sourcePositions.detailsLeft - sourcePositions.nameLeft)).toBeLessThanOrEqual(1)
  expect(sourcePositions.detailsTop).toBeGreaterThanOrEqual(sourcePositions.nameBottom)
  await page.keyboard.press('Escape')
  await expect(armorCard).toHaveCount(0)

  await page.getByRole('row', { name: /Five Stat Weapon/ }).hover()
  const weaponCard = page.locator('.hover-card[data-kind="item"]')
  await expect(weaponCard).toBeVisible()
  await page.keyboard.press('Alt')
  await expect(weaponCard).toHaveClass(/hover-card--pinned/)
  const statTops = await weaponCard
    .locator('.detail-fact-grid__cell')
    .evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().top)))
  expect(statTops.length).toBeGreaterThanOrEqual(5)
  expect(new Set(statTops.slice(0, 3)).size).toBe(1)
  expect(statTops[3]).toBeGreaterThan(statTops[0])
  const more = weaponCard.getByRole('button', { name: /\+\d+ more/ })
  await expect(more).toBeVisible()
  await more.click()
  const showLess = weaponCard.getByRole('button', { name: 'Show less', exact: true })
  await expect(showLess).toBeVisible()
  await showLess.focus()
  await page.keyboard.press('Enter')
  await expect(weaponCard.getByRole('button', { name: /\+\d+ more/ })).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('a loading bonus keeps its kind word and line height', async ({ page }) => {
  let releaseEffectDetail!: () => void
  const effectDetailResponse = new Promise<void>((resolve) => {
    releaseEffectDetail = resolve
  })
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === `/v1/effects/${charismaDetail.slug}`) await effectDetailResponse
    const response =
      path === `/v1/items/${capturedNecklace.slug}`
        ? capturedNecklace
        : path === `/v1/effects/${charismaDetail.slug}`
          ? charismaDetail
          : path === '/v1/items'
            ? {
                total: 1,
                limit: 200,
                offset: 0,
                items: [
                  {
                    slug: capturedNecklace.slug,
                    name: capturedNecklace.name,
                    slot: capturedNecklace.slot,
                    category: capturedNecklace.category,
                    item_type: capturedNecklace.item_type,
                    minimum_level: capturedNecklace.minimum_level,
                    enhancement_bonus: capturedNecklace.enhancement_bonus,
                    icon: capturedNecklace.icon,
                    pack: null,
                    is_raid: false,
                    is_rare: false,
                    is_legacy: capturedNecklace.is_legacy,
                    matched: null,
                  },
                ],
              }
            : path === '/v1/augments'
              ? { total: 0, limit: 200, offset: 0, augments: [] }
              : []
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })
  await page.goto(`/resources/items/${capturedNecklace.slug}`)
  await page.evaluate(() => document.fonts.ready)
  const detailPane = page.getByRole('region', { name: 'Item details', exact: true })
  const charismaRow = detailPane
    .locator('.resources-effect-ledger .ledger-row')
    .filter({ hasText: charismaDetail.name })
    .first()
  await expect(charismaRow).toBeVisible()
  await expect
    .poll(async () => {
      const before = await charismaRow.boundingBox()
      await page.evaluate(
        () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
      )
      const after = await charismaRow.boundingBox()
      return before !== null && after !== null && Math.abs(before.y - after.y) < 1
    })
    .toBe(true)
  await charismaRow.locator('.resources-hover-anchor').hover()
  const card = page.locator('.hover-card[data-kind="enchantment"]')
  const kicker = card.locator('.detail-card__kicker-row')
  await expect(card.getByText(/^(Alt|Option) to pin$/)).toBeVisible()
  await expect(kicker).toHaveText('Enchantment')
  await expect(card.locator('.detail-card__name')).toHaveText(charismaDetail.name)
  await expect(card.locator('.detail-card__facts')).toContainText(
    `Value+${capturedNecklace.effects.find((effect) => effect.effect.slug === charismaDetail.slug)!.value}`,
  )
  const loadingHeight = (await kicker.boundingBox())?.height
  await expect(card.getByText('Loading bonus…')).toBeVisible()
  releaseEffectDetail()
  await expect(
    card
      .locator('[data-section-key="found-on"] .detail-value-row')
      .filter({ has: page.getByText('Items', { exact: true }) })
      .locator('[data-card-piece="count"]'),
  ).toHaveText(charismaDetail.items.total.toLocaleString('en-US'))
  await expect(card.getByText('Loading bonus…')).toHaveCount(0)
  await expect(kicker).toHaveText('Enchantment')
  expect((await kicker.boundingBox())?.height).toBe(loadingHeight)
})
