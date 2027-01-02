import { browserAccessibleNames } from './accessibleNames'
import { expect, test, type Page } from '@playwright/test'
import type { ApiEffectDetail, ApiQuestDetail, ServedEffectDetail } from '../src/lib/api'
import { slugFromPathSegment } from '../src/lib/api/entityPaths'
import capturedGroupPage from '../src/features/resources/queries/fixtures/effects-page-groups.json' with { type: 'json' }
import effectPage from '../src/features/resources/queries/fixtures/effects-page.json' with { type: 'json' }
import spellsightResponse from '../src/features/resources/queries/fixtures/effects-page-spellsight.json' with { type: 'json' }
import mightyResponse from '../src/features/resources/queries/fixtures/effects-page-mighty.json' with { type: 'json' }
import capturedGroupDetail from '../src/features/resources/queries/fixtures/effect-charisma-skills.json' with { type: 'json' }
import capturedRaidPage from '../src/features/resources/queries/fixtures/quests-page-raids.json' with { type: 'json' }
import capturedSetPage from '../src/features/resources/queries/fixtures/sets-page.json' with { type: 'json' }
import { capturedAnswer } from '../src/test/capturedAnswer'

const items = [
  {
    slug: 'test-1',
    name: 'Bloodstone',
    slot: 'Trinket',
    category: 'Trinket',
    item_type: null,
    minimum_level: 12,
    enhancement_bonus: null,
    icon: null,
    pack: 'Vault of Night',
    is_raid: true,
    is_rare: false,
    is_legacy: false,
    matched: null,
  },
  {
    slug: 'test-2',
    name: 'Cloak of Night',
    slot: 'Back',
    category: 'Cloak',
    item_type: null,
    minimum_level: 20,
    enhancement_bonus: null,
    icon: null,
    pack: 'Shadowfell',
    is_raid: false,
    is_rare: false,
    is_legacy: false,
    matched: null,
  },
  {
    slug: 'test-3',
    name: 'Ring of Spell Storing',
    slot: 'Ring',
    category: 'Ring',
    item_type: null,
    minimum_level: 4,
    enhancement_bonus: null,
    icon: null,
    pack: 'Vault of Night',
    is_raid: false,
    is_rare: true,
    is_legacy: false,
    matched: null,
  },
]

function listPage<K extends string, Row>(
  rowsKey: K,
  rows: Row[],
): Record<K, Row[]> & {
  total: number
  limit: number
  offset: number
} {
  return { total: rows.length, limit: 10_000, offset: 0, [rowsKey]: rows } as Record<K, Row[]> & {
    total: number
    limit: number
    offset: number
  }
}

test.beforeEach(async ({ context }) => {
  await context.route('**/v1/**', async (route) => {
    const requestedUrl = new URL(route.request().url())
    const path = requestedUrl.pathname
    if (path === '/v1/items' && requestedUrl.searchParams.has('order')) {
      await route.fulfill(capturedAnswer('src/lib/api/fixtures/rejected-item-parameter.json'))
      return
    }
    const sortedItems = [...items]
    const sort = requestedUrl.searchParams.get('sort')
    if (sort === '-minimum_level' || sort === 'minimum_level') {
      const direction = sort.startsWith('-') ? -1 : 1
      sortedItems.sort((left, right) => (left.minimum_level - right.minimum_level) * direction)
    }
    const response =
      path === '/v1/items'
        ? {
            total: items.length,
            limit: 200,
            offset: Number(requestedUrl.searchParams.get('offset') ?? 0),
            items: sortedItems.slice(
              Number(requestedUrl.searchParams.get('offset') ?? 0),
              Number(requestedUrl.searchParams.get('offset') ?? 0) + 200,
            ),
          }
        : path === '/v1/effects'
          ? effectPage
          : path === '/v1/sets'
            ? listPage(
                'sets',
                capturedSetPage.sets.filter((set) =>
                  set.name
                    .toLowerCase()
                    .includes((requestedUrl.searchParams.get('q') ?? '').toLowerCase()),
                ),
              )
            : path === '/v1/equipment-slots'
              ? listPage('equipment_slots', [
                  { slug: 'test-1', name: 'Back', sort_order: 1, category: 'Armor' },
                  { slug: 'test-2', name: 'Ring', sort_order: 2, category: 'Jewelry' },
                  { slug: 'test-3', name: 'Trinket', sort_order: 3, category: 'Jewelry' },
                ])
              : path === '/v1/adventure-packs'
                ? listPage('adventure_packs', [
                    { slug: 'test-1', name: 'Shadowfell', is_free_to_play: false },
                    { slug: 'test-2', name: 'Vault of Night', is_free_to_play: false },
                  ])
                : path === '/v1/quests'
                  ? listPage('quests', [
                      { slug: 'test-7', name: 'The Raid', pack: 'Vault of Night', is_raid: true },
                      { slug: 'test-8', name: 'Another Raid', pack: 'Shadowfell', is_raid: true },
                    ])
                  : listPage('items', [])
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })
})

for (const width of [1440, 375]) {
  for (const interaction of ['mouse', 'keyboard']) {
    test(`fully visible Group captions have no hint by ${interaction} at ${width}px`, async ({
      page,
    }) => {
      await page.addInitScript(() => localStorage.clear())
      await page.setViewportSize({ width, height: 900 })
      await page.route('**/v1/effects?*', (route) => route.fulfill({ json: capturedGroupPage }))
      await page.goto('/resources/items')
      await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
      const groupIndex = capturedGroupPage.effects.findIndex(
        (group) => group.name === 'All Ability Scores',
      )
      expect(groupIndex).toBeGreaterThanOrEqual(0)
      const group = capturedGroupPage.effects[groupIndex]
      const option = page.getByRole('option', { name: `${group.name} Group`, exact: true })
      const caption = option.locator('.combobox-option-caption .separated-facts')
      await expect(caption).toHaveText('Group')
      expect(
        await caption.evaluate((element) => {
          const range = document.createRange()
          range.selectNodeContents(element)
          return range.getBoundingClientRect().width <= element.getBoundingClientRect().width
        }),
      ).toBe(true)
      if (interaction === 'mouse') {
        await caption.hover()
      } else {
        await page.mouse.move(0, 0)
        const search = page.getByRole('combobox', { name: 'Bonuses', exact: true })
        for (let index = 1; index <= groupIndex; index++) {
          await search.press('ArrowDown')
          await expect(search).toHaveAttribute(
            'aria-activedescendant',
            await page
              .getByRole('option')
              .nth(index)
              .evaluate((element) => element.id),
          )
        }
        await expect(search).toBeFocused()
      }
      await page.waitForTimeout(350)
      await expect(page.getByRole('tooltip')).toHaveCount(0)
    })
  }
  for (const captionCase of [
    {
      picker: 'Bonuses',
      path: '/v1/effects',
      bonus: effectPage.effects.find((effect) => effect.name === 'Alignment Absorption')!,
      query: 'alignment',
      caption: 'Stat, Any type',
    },
  ]) {
    for (const interaction of ['mouse', 'keyboard']) {
      test(`${captionCase.picker} captions yield to names and keyboard cards by ${interaction} at ${width}px`, async ({
        page,
      }) => {
        await page.addInitScript(() => localStorage.clear())
        await page.setViewportSize({ width, height: 900 })
        const { bonus } = captionCase
        const bonusDetail: ServedEffectDetail = {
          ...capturedGroupDetail,
          ...bonus,
          kind: bonus.kind as ApiEffectDetail['kind'],
          slug: slugFromPathSegment(bonus.slug)!,
          bonuses: capturedGroupDetail.bonuses.map((groupBonus) => ({
            ...groupBonus,
            target: { ...groupBonus.target, slug: slugFromPathSegment(groupBonus.target.slug)! },
            target_kind:
              groupBonus.target_kind as ApiEffectDetail['bonuses'][number]['target_kind'],
          })),
          items: { ...capturedGroupDetail.items, items: [] },
          augments: { ...capturedGroupDetail.augments, augments: [] },
          set_tiers: { ...capturedGroupDetail.set_tiers, set_tiers: [] },
        }
        await page.route(
          (url) => url.pathname === captionCase.path,
          (route) =>
            route.fulfill({
              json:
                new URL(route.request().url()).searchParams.get('view') === 'full'
                  ? listPage('effects', [bonusDetail])
                  : listPage('effects', [bonus]),
            }),
        )
        await page.goto('/resources/items')
        await page.getByRole('button', { name: captionCase.picker, exact: true }).click()
        const search = page.getByRole('combobox', { name: captionCase.picker, exact: true })
        const filteredOptionsResponse = page.waitForResponse((response) => {
          const url = new URL(response.url())
          return (
            url.pathname === captionCase.path && url.searchParams.get('q') === captionCase.query
          )
        })
        await search.fill(captionCase.query)
        await filteredOptionsResponse
        await page
          .getByRole('listbox', { name: captionCase.picker, exact: true })
          .evaluate((element) => {
            element.style.width = '200px'
          })
        const option = page.getByRole('option', {
          name: `${bonus.name} ${captionCase.caption}`,
          exact: true,
        })
        const label = option.locator('.combobox-option-label')
        await expect(label).toHaveText(bonus.name)
        expect(await label.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
          true,
        )
        const caption = option.locator('.combobox-option-caption')
        await expect(caption).toHaveText(captionCase.caption)
        expect(
          await caption.locator('.separated-facts').evaluate((element) => {
            const range = document.createRange()
            range.selectNodeContents(element)
            return range.getBoundingClientRect().width - element.getBoundingClientRect().width
          }),
        ).toBeGreaterThan(32)
        const bounds = await option.boundingBox()
        expect(bounds).not.toBeNull()
        expect(bounds!.x).toBeGreaterThanOrEqual(0)
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width)
        const hint = page.getByRole('tooltip')
        if (interaction === 'mouse') {
          await caption.hover()
          await expect(hint).toHaveText(captionCase.caption)
          await caption.click()
          await expect(page.getByRole('option')).toHaveCount(1 + bonus.bonus_types.length)
          await expect(option).toHaveAttribute('aria-selected', 'false')
          await expect(search).toBeFocused()
          await caption.click()
          await expect(page.getByRole('option')).toHaveCount(1)
          await label.click()
          await expect(option).toHaveAttribute('aria-selected', 'true')
          await label.click()
          await expect(option).toHaveAttribute('aria-selected', 'false')
          await page.mouse.move(0, 0)
          await expect(hint).toHaveCount(0)
          await label.hover()
          await expect(page.getByRole('dialog')).toContainText(bonus.name)
        } else {
          const popup = page.getByRole('dialog')
          await page.mouse.move(0, 0)
          await search.press('ArrowUp')
          await expect(search).toHaveAttribute(
            'aria-activedescendant',
            await option.evaluate((element) => element.id),
          )
          await expect(search).toBeFocused()
          await expect(popup).toContainText(bonus.name)
          await search.press('Escape')
          await expect(popup).toHaveCount(0)
          await expect(search).toBeFocused()
          await search.press('ArrowDown')
          await expect(popup).toContainText(bonus.name)
          await search.press('Enter')
          await expect(option).toHaveAttribute('aria-selected', 'true')
          await expect(popup).toHaveCount(0)
          await expect(search).toBeFocused()
          await search.press('ArrowDown')
          await expect(popup).toContainText(bonus.name)
          await search.fill('')
          await expect(popup).toHaveCount(0)
        }
      })
    }
  }
}

const [statWithTypes] = effectPage.effects
const groupWithTypes = capturedGroupPage.effects.find((effect) => effect.bonus_types.length > 0)!

for (const { arrival, bonus, page: vocabularyPage, drawnValue } of [
  {
    arrival: 'the bonus list arrives and the stat has types',
    bonus: statWithTypes,
    page: effectPage,
    drawnValue: `${statWithTypes.name}: Any type`,
  },
  {
    arrival: 'the bonus list arrives and the bonus takes no type',
    bonus: groupWithTypes,
    page: capturedGroupPage,
    drawnValue: groupWithTypes.name,
  },
  {
    arrival: 'the bonus list fails to load and arrives when the picker opens',
    bonus: statWithTypes,
    page: null,
    drawnValue: `${statWithTypes.name}: Any type`,
  },
])
  test(`nothing in the applied row moves when ${arrival}`, async ({ page }) => {
    let answer: (() => void) | null = null
    let isHeld = false
    await page.route('**/v1/effects?*', async (route) => {
      if (isHeld) await new Promise<void>((resolve) => (answer = resolve))
      if (isHeld && !vocabularyPage) return route.fulfill({ status: 500, body: 'Unavailable' })
      return route.fulfill({
        json: bonus === groupWithTypes ? capturedGroupPage : effectPage,
      })
    })
    await page.goto('/resources/items')
    await page.getByRole('button', { name: 'Rare only', exact: true }).click()
    await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
    await page.getByRole('option', { name: new RegExp(`^${bonus.name} `) }).click()
    isHeld = true
    await page.reload()
    await page.getByRole('button', { name: 'Show applied, 2', exact: true }).click()
    const appliedRow = page.getByRole('region', { name: 'Applied filters', exact: true })
    const value = appliedRow.getByRole('button', {
      name: new RegExp(`^Remove Bonuses: ${bonus.name}`),
    })
    await expect(value).toHaveAccessibleName(`Remove Bonuses: ${bonus.name}`)
    await page.evaluate(() => document.fonts.ready)
    const boxes = (): Promise<Record<string, number>[]> =>
      page
        .locator(
          '.filter-chip-row *, .filter-applied-toggle-row *, .filter-applied-values, .filter-applied-values *',
        )
        .evaluateAll((elements) =>
          elements.map((element) => {
            const { x, y, width, height } = element.getBoundingClientRect()
            return { x, y, width, height }
          }),
        )
    const heldBoxes = await boxes()
    await expect.poll(() => answer !== null).toBe(true)
    const response = page.waitForResponse((response) => response.url().includes('/v1/effects?'))
    answer!()
    await (await response).finished()
    if (!vocabularyPage) {
      expect(await boxes()).toEqual(heldBoxes)
      isHeld = false
    }
    const bonusesChip = page.getByRole('button', { name: 'Bonuses', exact: true })
    await bonusesChip.click()
    await expect(page.getByRole('option').first()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect.poll(async () => (await value.innerText()).trim()).toBe(drawnValue)
    expect(await boxes()).toEqual(heldBoxes)
  })

test('a restored typed bonus reads as a name and a type before any list is asked for', async ({
  page,
}) => {
  const [bonusType] = statWithTypes.bonus_types
  await page.goto('/resources/items')
  await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
  await page
    .getByRole('option', { name: new RegExp(`^${statWithTypes.name} `) })
    .getByText('Stat, Any type')
    .click()
  await page
    .getByRole('option', {
      name: `${statWithTypes.name} (${bonusType.name}) ${bonusType.item_count}`,
      exact: true,
    })
    .click()
  const vocabularyRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/v1/effects?')) vocabularyRequests.push(request.url())
  })
  await page.reload()
  await page.getByRole('button', { name: 'Show applied, 1', exact: true }).click()
  await expect(
    page.getByRole('button', {
      name: `Remove Bonuses: ${statWithTypes.name} (${bonusType.name})`,
      exact: true,
    }),
  ).toHaveText(`${statWithTypes.name}: ${bonusType.name}`)
  expect(vocabularyRequests).toEqual([])
})

for (const { found, name } of [
  {
    found: mightyResponse,
    name: 'Strength Skills Group, also: Mighty Skills Bonus',
  },
  { found: spellsightResponse, name: 'Spellcraft Stat, Any type, also: Spellsight' },
])
  test(`an option found by its other name is read as "${name}"`, async ({ page }) => {
    await page.route('**/v1/effects?*', (route) => route.fulfill({ json: found }))
    await page.goto('/resources/items')
    await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
    const option = page.getByRole('option').filter({ has: page.locator('.combobox-option-alias') })
    await expect(option).toHaveCount(1)
    await expect(option).toHaveAccessibleName(name)
    expect(await browserAccessibleNames(page, 'option')).toContain(name)
    const readLines = (await option.innerText()).split('\n').map((line) => line.trim())
    expect(readLines.join(' ')).toBe(name)
    expect(readLines.filter((line) => line.startsWith(','))).toEqual([])
  })

test('the hint of a caption cut short beside an alias ends with its last fact', async ({
  page,
}) => {
  await page.route('**/v1/effects?*', (route) => route.fulfill({ json: spellsightResponse }))
  await page.goto('/resources/items')
  await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
  await page.getByRole('listbox', { name: 'Bonuses', exact: true }).evaluate((list) => {
    list.style.width = '160px'
  })
  await page
    .getByRole('option')
    .filter({ has: page.locator('.combobox-option-alias') })
    .locator('.combobox-option-caption')
    .hover()
  const hint = page.getByRole('tooltip')
  await expect(hint).toBeVisible()
  expect(await hint.textContent()).toBe('Stat, Any type')
})

for (const width of [1440, 375])
  test(`the alias a group was found by stands whole on a line under its name at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    const [group] = mightyResponse.effects
    await page.route('**/v1/effects?*', (route) => route.fulfill({ json: mightyResponse }))
    await page.goto('/resources/items')
    await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
    const option = page.getByRole('option', {
      name: `${group.name} Group, also: ${group.matched_alias}`,
      exact: true,
    })
    const alias = option.locator('.combobox-option-alias')
    await expect(alias).toHaveText(`also: ${group.matched_alias}`)
    for (const listWidth of ['', '120px']) {
      await page.getByRole('listbox', { name: 'Bonuses', exact: true }).evaluate((list, width) => {
        list.style.width = width
      }, listWidth)
      const [labelBox, aliasBox, optionBox] = await Promise.all(
        [option.locator('.combobox-option-label'), alias, option].map((part) => part.boundingBox()),
      )
      expect(aliasBox!.y).toBeGreaterThanOrEqual(labelBox!.y + labelBox!.height - 0.5)
      expect(aliasBox!.x).toBeCloseTo(labelBox!.x)
      expect(aliasBox!.y + aliasBox!.height).toBeLessThanOrEqual(optionBox!.y + optionBox!.height)
      expect(await alias.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0)
    }
  })

const raid = capturedRaidPage.quests.find((quest) => quest.is_raid)!
const questDetail: ApiQuestDetail = {
  ...raid,
  slug: slugFromPathSegment(raid.slug)!,
  pack: { ...raid.pack, slug: slugFromPathSegment(raid.pack.slug)! },
  patron: { ...raid.patron, slug: slugFromPathSegment(raid.patron.slug)! },
  items: [],
  augments: [],
}

test('Raid rows show only the name and cache the quest card after two hovers at 1440px', async ({
  page,
}) => {
  const detailPath = `/v1/quests/${raid.slug}`
  const detailRequests: string[] = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/v1/quests/')) detailRequests.push(path)
  })
  await page.addInitScript(() => localStorage.clear())
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route(
    (url) => url.pathname === '/v1/quests',
    (route) => route.fulfill({ json: capturedRaidPage }),
  )
  await page.route(
    (url) => url.pathname === detailPath,
    (route) => route.fulfill({ json: questDetail }),
  )
  await page.goto('/resources/items')
  await page.getByRole('button', { name: 'Raid', exact: true }).click()
  const option = page.getByRole('option', { name: new RegExp(raid.name) })
  await expect(option).toHaveText(raid.name)
  await expect(option.locator('.combobox-option-caption')).toHaveCount(0)
  expect(detailRequests).toEqual([])
  for (let hover = 0; hover < 2; hover++) {
    await option.locator('.combobox-option-label').hover()
    const card = page.getByRole('dialog')
    await expect(card.getByRole('heading', { name: raid.name, exact: true })).toBeVisible()
    await expect(card.getByText(raid.pack.name, { exact: true })).toBeVisible()
    expect(detailRequests).toEqual([detailPath])
    await page.mouse.move(0, 0)
    await expect(card).toHaveCount(0)
  }
})

for (const width of [1440, 1024, 768, 375]) {
  test(`pointer and arrow keys open the Raid quest card clear of the option at ${width}px`, async ({
    page,
  }) => {
    const detailPath = `/v1/quests/${raid.slug}`
    const detailRequests: string[] = []
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname
      if (path.startsWith('/v1/quests/')) detailRequests.push(path)
    })
    await page.addInitScript(() => localStorage.clear())
    await page.setViewportSize({ width, height: 900 })
    await page.route(
      (url) => url.pathname === '/v1/quests',
      (route) => route.fulfill({ json: capturedRaidPage }),
    )
    await page.route(
      (url) => url.pathname === detailPath,
      (route) => route.fulfill({ json: questDetail }),
    )
    await page.goto('/resources/items')
    await page.getByRole('button', { name: 'Raid', exact: true }).click()
    const search = page.getByRole('combobox', { name: 'Raid', exact: true })
    const option = page.getByRole('option', { name: raid.name, exact: true })
    await expect(option).toBeVisible()
    await page.mouse.move(0, 0)
    await page.clock.install()
    await page.clock.runFor(1000)
    expect(detailRequests).toEqual([])
    for (const key of ['pointer', 'ArrowDown', 'ArrowUp']) {
      if (key === 'pointer') await option.locator('.combobox-option-label').hover()
      else await search.press(key)
      await expect(search).toHaveAttribute(
        'aria-activedescendant',
        await option.evaluate((element) => element.id),
      )
      await expect(search).toBeFocused()
      await page.clock.runFor(1000)
      const card = page.getByRole('dialog')
      await expect(card.getByRole('heading', { name: raid.name, exact: true })).toBeVisible()
      await expect(card.getByText(raid.pack.name, { exact: true })).toBeVisible()
      expect(detailRequests).toEqual([detailPath])
      const menu = (await page.locator('.combobox-menu').boundingBox())!
      const row = (await option.boundingBox())!
      const box = (await card.boundingBox())!
      if (width === 1440)
        expect(box.x >= menu.x + menu.width || box.x + box.width <= menu.x).toBe(true)
      else expect(box.y >= row.y + row.height || box.y + box.height <= row.y).toBe(true)
      await search.press('Escape')
      await expect(card).toHaveCount(0)
      await expect(search).toBeVisible()
    }
    await search.press('Escape')
    await expect(search).toHaveCount(0)
  })
}

test('only the text of a wrapped Socket name opens its card and clicking it picks', async ({
  page,
}) => {
  await page.goto('/dev/components')
  const specimen = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: 'Every chip', exact: true }) })
  await specimen.getByRole('button', { name: 'Socket', exact: true }).click()
  const search = page.getByRole('combobox')
  const row = page.getByRole('option', { name: /upgrade: tier 2 .*vaults/ })
  const label = row.locator('.combobox-option-label')
  await search.press('ArrowDown')
  const card = page.locator('.hover-card[data-kind="socket"]')
  await expect(card).toBeVisible()
  await search.press('Escape')
  await expect(card).toHaveCount(0)
  const background = await row.evaluate((element) => getComputedStyle(element).backgroundColor)
  const { text, gap } = await label.evaluate((element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    const lines = [...range.getClientRects()]
    const last = lines.at(-1)!
    const right = element.getBoundingClientRect().right
    return {
      text: { x: last.left + 3, y: last.top + last.height / 2 },
      gap: { x: (last.right + right) / 2, width: right - last.right },
    }
  })
  expect(gap.width).toBeGreaterThan(4)
  await page.mouse.move(text.x, text.y)
  await expect(card).toBeVisible()
  await page.mouse.move(gap.x, text.y)
  await expect(card).toHaveCount(0)
  await expect(row).toHaveCSS('background-color', background)
  const name = row.getByText(/upgrade: tier 2 .*vaults/)
  const link = page.locator('.resources-effect-name .resources-hover-anchor').first()
  const style = (element: Element): string[] => {
    const { color, textDecorationLine, textDecorationColor } = getComputedStyle(element)
    return [color, textDecorationLine, textDecorationColor]
  }
  const normal = await link.evaluate(style)
  expect(await name.evaluate(style)).toEqual(normal)
  await page.mouse.move(text.x, text.y)
  await expect(card).toBeVisible()
  await expect(name).toHaveCSS('text-decoration-color', normal[0])
  await expect(row).toHaveCSS('background-color', background)
  await page.mouse.click(text.x, text.y)
  await expect(row).toHaveAttribute('aria-selected', 'true')
  await expect(card).toHaveCount(0)
})

test.describe('touch filters', () => {
  test.use({ hasTouch: true })
  test('tapping a Raid name picks without opening or requesting its card', async ({ page }) => {
    const details: string[] = []
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname
      if (path.startsWith('/v1/quests/')) details.push(path)
    })
    await page.goto('/resources/items')
    await page.getByRole('button', { name: 'Raid', exact: true }).tap()
    const option = page.getByRole('option', { name: 'Another Raid', exact: true })
    const name = option.getByText('Another Raid')
    await expect(name).toHaveCSS('text-decoration-line', 'underline')
    await page.clock.install()
    await name.tap()
    await expect(option).toHaveAttribute('aria-selected', 'true')
    await page.clock.runFor(1000)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(details).toEqual([])
  })
})

for (const interaction of ['pointer', 'ArrowDown']) {
  test(`Alt pins a Socket filter card opened by ${interaction} and returns to search`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/dev/components')
    const specimen = page
      .locator('article')
      .filter({ has: page.getByRole('heading', { name: 'Every chip', exact: true }) })
    await specimen.getByRole('button', { name: 'Socket', exact: true }).click()
    const search = page.getByRole('combobox', { name: 'Socket', exact: true })
    await expect(search).toBeFocused()
    await search.fill('fang')
    const option = page.getByRole('option')
    await expect(option).toHaveCount(1)
    if (interaction === 'pointer') await option.locator('.combobox-option-label').hover()
    else await search.press('ArrowDown')
    const card = page.locator('.hover-card[data-kind="socket"]')
    await expect(card).toBeVisible()
    await search.press('Alt')
    await expect(card).toBeFocused()
    await page.keyboard.press('Tab')
    const system = card.getByRole('button', { name: 'Dinosaur Bone', exact: true })
    await expect(system).toBeFocused()
    await expect(search).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(card).toHaveCount(0)
    await expect(search).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(search).toHaveCount(0)
  })
}

async function serveBonusOptions(
  page: Page,
  effects = [...effectPage.effects, ...mightyResponse.effects],
): Promise<void> {
  const details: ApiEffectDetail[] = effects.map((effect) => ({
    ...capturedGroupDetail,
    ...effect,
    slug: slugFromPathSegment(effect.slug)!,
    kind: effect.kind as ApiEffectDetail['kind'],
    bonuses: [],
    items: { ...capturedGroupDetail.items, items: [] },
    augments: { ...capturedGroupDetail.augments, augments: [] },
    set_tiers: { ...capturedGroupDetail.set_tiers, set_tiers: [] },
  }))
  await page.route(
    (url) => url.pathname === '/v1/effects',
    (route) => {
      const parameters = new URL(route.request().url()).searchParams
      const query = parameters.get('q') ?? ''
      return route.fulfill({
        json:
          parameters.get('view') === 'full'
            ? listPage('effects', details)
            : listPage(
                'effects',
                effects.filter((effect) => effect.name.toLowerCase().includes(query)),
              ),
      })
    },
  )
}

test('leaving the browser closes the hovered filter card', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await serveBonusOptions(page)
  await page.goto('/resources/items')
  await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
  await page.locator('.combobox-option-label').first().hover()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.mouse.move(-1, -1)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('a repeated Bonuses search never leaves a card for a different option', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const effects = [...effectPage.effects, capturedGroupPage.effects[0]]
  await serveBonusOptions(page, effects)
  await page.goto('/resources/items')
  await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
  const search = page.getByRole('combobox', { name: 'Bonuses', exact: true })
  const options = page.getByRole('option')
  const third = options.nth(2)
  const card = page.getByRole('dialog')
  await expect(options).toHaveCount(effects.length)
  await third.locator('.combobox-option-label').hover()
  await expect(card).toBeVisible()
  await page.mouse.move(0, 0)
  await expect(card).toHaveCount(0)
  await search.fill('c')
  await expect(options).toHaveCount(3)
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 1000)
  await search.clear()
  await page.clock.runFor(200)
  await expect(options).toHaveCount(effects.length)
  await search.fill('c')
  await search.press('ArrowDown')
  await search.press('ArrowDown')
  await page.clock.runFor(125)
  await expect(search).toHaveAttribute('aria-activedescendant', await third.evaluate((el) => el.id))
  const before = await third.locator('.combobox-option-label').innerText()
  await expect(card).toContainText(before, { ignoreCase: true })
  await page.clock.runFor(300)
  await expect(options).toHaveCount(3)
  await expect(search).toHaveAttribute('aria-activedescendant', await third.evaluate((el) => el.id))
  expect(await third.locator('.combobox-option-label').innerText()).not.toBe(before)
  await expect(card).toHaveCount(0)
})

for (const picker of ['Socket', 'Bonuses']) {
  for (const pointerAction of ['move', 'click']) {
    test(`${picker} keyboard cards survive a stationary pointer and yield to ${pointerAction}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      if (picker === 'Bonuses') {
        await serveBonusOptions(page)
        await page.goto('/resources/items')
        await page.getByRole('button', { name: picker, exact: true }).click()
      } else {
        await page.goto('/dev/components')
        const specimen = page
          .locator('article')
          .filter({ has: page.getByRole('heading', { name: 'Every chip', exact: true }) })
        await specimen.getByRole('button', { name: picker, exact: true }).click()
      }
      const search = page.getByRole('combobox', { name: picker, exact: true })
      const options = page.getByRole('option')
      await expect(options.first()).toBeVisible()
      await page.locator('.combobox-options').evaluate((element) => {
        element.style.maxHeight = '100px'
      })
      const count = await options.count()
      expect(count).toBeGreaterThan(3)
      if (picker === 'Bonuses') {
        await page.locator('.combobox-option-caption-text').evaluateAll((elements) => {
          for (const element of elements) (element as HTMLElement).style.maxWidth = '1px'
        })
        for (const caption of await page.locator('.combobox-option-caption').all()) {
          await caption.hover()
          await expect(page.getByRole('tooltip')).toBeVisible()
        }
      }
      const firstTarget = options
        .first()
        .locator(picker === 'Bonuses' ? '.combobox-option-caption' : '.combobox-option-label')
      await firstTarget.scrollIntoViewIfNeeded()
      const bounds = (await firstTarget.boundingBox())!
      const pointer = {
        x: bounds.x + (picker === 'Bonuses' ? bounds.width - 2 : 3),
        y: bounds.y + (picker === 'Bonuses' ? bounds.height / 2 : 9),
      }
      await page.mouse.move(pointer.x, pointer.y)
      await expect(page.getByRole(picker === 'Bonuses' ? 'tooltip' : 'dialog')).toBeVisible()
      await page.clock.install()
      for (let index = 1; index < count; index++) {
        await search.press('ArrowDown')
        await expect(search).toHaveAttribute(
          'aria-activedescendant',
          await options.nth(index).evaluate((element) => element.id),
        )
        await page.clock.runFor(1000)
        if (picker === 'Bonuses') {
          expect(
            await page.evaluate(
              ({ x, y }) =>
                Boolean(document.elementFromPoint(x, y)?.closest('.combobox-option-caption')),
              pointer,
            ),
          ).toBe(true)
        }
        await expect(page.getByRole('dialog')).toContainText(
          await options.nth(index).locator('.combobox-option-label').innerText(),
          { ignoreCase: true },
        )
        await expect(page.getByRole('tooltip')).toHaveCount(0)
      }
      const pointerRowId = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest('[role="option"]')?.id,
        pointer,
      )
      expect(pointerRowId).toBeTruthy()
      expect(pointerRowId).not.toBe(await options.last().getAttribute('id'))
      const pointerRow = page.locator(`[id="${pointerRowId}"]`)
      if (pointerAction === 'click') {
        await page.mouse.click(pointer.x, pointer.y)
        await expect(page.getByRole('dialog')).toHaveCount(0)
      } else {
        if (picker === 'Bonuses') await page.mouse.move(pointer.x + 1, pointer.y)
        else await pointerRow.locator('[data-card-name]').hover()
        await page.clock.runFor(1000)
        if (picker === 'Bonuses') await expect(page.getByRole('tooltip')).toBeVisible()
        else
          await expect(page.getByRole('dialog')).toContainText(
            await pointerRow.locator('.combobox-option-label').innerText(),
            { ignoreCase: true },
          )
      }
      await expect(search).toHaveAttribute(
        'aria-activedescendant',
        pointerAction === 'click' ? pointerRowId! : await options.last().evaluate((row) => row.id),
      )
    })
  }
}

test('keeps the keyboard highlight when options appear beneath empty menu space', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/dev/components')
  const specimen = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: 'Every chip', exact: true }) })
  await specimen.getByRole('button', { name: 'Socket', exact: true }).click()
  const search = page.getByRole('combobox', { name: 'Socket', exact: true })
  await search.fill('red')
  await expect(page.getByRole('option')).toHaveCount(1)
  const list = page.locator('.combobox-options')
  await list.evaluate((element) => {
    element.style.minHeight = '150px'
  })
  const bounds = (await list.boundingBox())!
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 60)
  await search.press('ArrowDown')
  await expect(page.getByRole('dialog')).toBeVisible()
  await search.fill('')
  const options = page.getByRole('option')
  await expect(options.nth(3)).toBeVisible()
  await expect(search).toHaveAttribute(
    'aria-activedescendant',
    await options.first().evaluate((element) => element.id),
  )
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('shows loot status in its columns and keeps the count on the applied line', async ({
  page,
}) => {
  await page.route(/\/v1\/items\?/, async (route) => {
    const isRareOnly = new URL(route.request().url()).searchParams.get('rare') === 'true'
    const listedItems = isRareOnly ? items.filter((item) => item.is_rare) : items
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        total: listedItems.length,
        limit: 200,
        offset: 0,
        items: listedItems,
      }),
    })
  })
  await page.goto('/resources/items')
  const table = page.getByRole('table', { name: 'items list', exact: true })
  await expect(table).toBeVisible()
  for (const [name, raid, rare] of [
    ['Bloodstone', 'Yes', '—'],
    ['Cloak of Night', '—', '—'],
    ['Ring of Spell Storing', '—', 'Yes'],
  ]) {
    const cells = table.getByRole('row', { name: new RegExp(name) }).getByRole('cell')
    await expect(cells.nth(0)).toHaveText(name)
    await expect(cells.nth(0).locator('.resources-chip')).toHaveCount(0)
    await expect(cells.nth(4)).toHaveText(raid)
    await expect(cells.nth(5)).toHaveText(rare)
  }
  const colors = await page.evaluate(() => {
    const sample = document.createElement('span')
    document.body.append(sample)
    const resolved = ['--text-accent', '--text-body', '--text-faint'].map((token) => {
      sample.style.color = `var(${token})`
      return getComputedStyle(sample).color
    })
    sample.remove()
    return resolved
  })
  const bloodstoneCells = table.getByRole('row', { name: /Bloodstone/ }).getByRole('cell')
  const ringCells = table.getByRole('row', { name: /Ring of Spell Storing/ }).getByRole('cell')
  await expect(bloodstoneCells.nth(4).locator('span')).toHaveCSS('color', colors[0])
  await expect(bloodstoneCells.nth(5).locator('span')).toHaveCSS('color', colors[2])
  await expect(ringCells.nth(4).locator('span')).toHaveCSS('color', colors[2])
  await expect(ringCells.nth(5).locator('span')).toHaveCSS('color', colors[1])
  await expect(ringCells.nth(5).locator('span')).toHaveCSS('font-size', '12.5px')
  const appliedLine = page.locator('.filter-applied-toggle-row')
  const resultCount = appliedLine.locator('.resources-result-count')
  await expect(appliedLine).toHaveText('3 results')
  await expect(appliedLine).toHaveCSS('justify-content', 'space-between')
  await expect(appliedLine).toHaveCSS('gap', '12px')
  await expect(appliedLine).toHaveCSS('min-height', '20px')
  await expect(resultCount).toHaveAttribute('aria-live', 'polite')
  await expect(resultCount).toHaveCSS('font-family', /Source Sans 3/)
  await expect(resultCount).toHaveCSS('font-size', '12px')
  await expect(resultCount).toHaveCSS('color', colors[2])
  const resultNumber = resultCount.locator('.num')
  await expect(resultNumber).toHaveText('3')
  await expect(resultNumber).toHaveCSS('font-family', /JetBrains Mono/)
  await expect(resultNumber).toHaveCSS('font-size', '11.5px')
  const countRightGap = async (): Promise<number> =>
    appliedLine.evaluate((line) => {
      const count = line.querySelector('.resources-result-count')
      if (!count) return Number.NaN
      return Math.round(line.getBoundingClientRect().right - count.getBoundingClientRect().right)
    })
  await expect.poll(countRightGap).toBe(0)
  await expect(page.getByRole('searchbox', { name: 'Search items', exact: true })).toHaveAttribute(
    'aria-describedby',
    await resultCount.evaluate((count) => count.id),
  )
  await page.getByRole('button', { name: 'Rare only', exact: true }).click()
  await expect(
    appliedLine.getByRole('button', { name: 'Show applied, 1', exact: true }),
  ).toBeVisible()
  await expect(resultCount).toHaveText('1 result')
  await expect.poll(countRightGap).toBe(0)
})

test('selects every captured set and sends repeated names with All mode', async ({ page }) => {
  const itemRequests: URL[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/v1/items') itemRequests.push(url)
  })
  await page.goto('/resources/items')
  const setChip = page.getByRole('button', { name: 'Set', exact: true })
  await setChip.click()
  const picker = page.getByRole('group', { name: 'Set picker', exact: true })
  const setNames = capturedSetPage.sets.map((set) => set.name)
  for (const name of setNames) await picker.getByRole('option', { name }).click()
  await picker.getByRole('button', { name: 'All', exact: true }).click()
  await expect.poll(() => itemRequests.at(-1)?.searchParams.getAll('set')).toEqual(setNames)
  await expect.poll(() => itemRequests.at(-1)?.searchParams.get('set_match')).toBe('all')
  await setChip.click()
  await expect(setChip.locator('..').locator('.filter-chip-badge')).toHaveText(
    String(setNames.length),
  )
})

test('filter chips keep their label width when values are selected', async ({ page }) => {
  await page.goto('/resources/items')
  await expect(page.getByRole('table', { name: 'items list', exact: true })).toBeVisible()
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  const chips = page.locator('.filter-chip-wrap .filter-chip')
  await expect(chips.nth(0).locator('.filter-chip-text')).toHaveText('ML')
  await expect(chips.nth(0)).toHaveAttribute('aria-label', 'Minimum level')
  const widths = await Promise.all(
    [0, 1, 2].map((index) =>
      chips.nth(index).evaluate((chip) => (chip as HTMLElement).offsetWidth),
    ),
  )
  await chips.nth(0).click()
  await page.getByRole('spinbutton', { name: 'Min ML', exact: true }).fill('20')
  await page.getByRole('spinbutton', { name: 'Max ML', exact: true }).fill('32')
  await page.getByRole('spinbutton', { name: 'Max ML', exact: true }).press('Enter')
  await expect(chips.nth(0)).toHaveAttribute('aria-label', 'Minimum level: 20–32')
  const slotChip = chips.nth(1)
  await slotChip.click()
  await page.getByRole('option', { name: 'Back', exact: true }).click()
  await expect(slotChip.locator('.filter-chip-text')).toHaveText('Gear slot')
  await expect(slotChip).toHaveAttribute('data-tip', 'Gear slot: Back')
  await expect(page.locator('.filter-chip-wrap').nth(1).locator('.filter-chip-badge')).toHaveText(
    '1',
  )
  const bonusesChip = chips.nth(2)
  await bonusesChip.click()
  await page.getByRole('option', { name: /Acid Absorption.*Stat/ }).click()
  await page.getByRole('option', { name: /Alignment Absorption.*Stat/ }).click()
  await expect(bonusesChip.locator('.filter-chip-text')).toHaveText('Bonuses')
  await expect(page.locator('.filter-chip-wrap').nth(2).locator('.filter-chip-badge')).toHaveText(
    '2',
  )
  for (const index of [0, 1, 2]) {
    expect(await chips.nth(index).evaluate((chip) => (chip as HTMLElement).offsetWidth)).toBe(
      widths[index],
    )
  }
})

test('selected picker options move to the top only when reopened and show a footer', async ({
  page,
}) => {
  await page.goto('/resources/items')
  await expect(page.getByRole('table', { name: 'items list', exact: true })).toBeVisible()
  const slotChip = page.getByRole('button', { name: 'Gear slot', exact: true })
  await slotChip.click()
  const picker = page.getByRole('group', { name: 'Gear slot picker', exact: true })
  const optionLabels = (): Promise<string[]> => picker.getByRole('option').allTextContents()
  await expect(picker.locator('.combobox-footer')).toContainText('3 of 3')
  await expect(picker.locator('.combobox-option-wrap--divider')).toHaveCount(0)
  expect(await optionLabels()).toEqual(['Back', 'Ring', 'Trinket'])
  await picker.getByRole('option', { name: 'Ring', exact: true }).click()
  expect(await optionLabels()).toEqual(['Back', 'Ring', 'Trinket'])
  await expect(picker.locator('.combobox-option-wrap--divider')).toHaveCount(0)
  await slotChip.click()
  await slotChip.click()
  expect(await optionLabels()).toEqual(['Ring', 'Back', 'Trinket'])
  const divider = picker.locator('.combobox-option-wrap--divider')
  await expect(divider.getByRole('option', { name: 'Ring', exact: true })).toBeVisible()
  expect(
    await divider.evaluate((element) => {
      const style = getComputedStyle(element)
      return [style.borderBottomWidth, style.paddingBottom, style.marginBottom]
    }),
  ).toEqual(['1px', '3px', '3px'])
  await picker.getByRole('combobox', { name: 'Gear slot', exact: true }).fill('Ring')
  await expect(divider).toHaveCount(0)
})

for (const theme of ['dark', 'light']) {
  test(`ledger and filters work in ${theme} theme at desktop and 375px`, async ({ page }) => {
    await page.addInitScript((selectedTheme) => localStorage.setItem('theme', selectedTheme), theme)
    await page.goto('/resources/items')
    await expect(page.getByRole('table', { name: 'items list', exact: true })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await expect(page.getByRole('columnheader', { name: /Pack/ })).toBeVisible()
    await expect
      .poll(() =>
        page.locator('.ledger-header-cell[data-column-key="ml"]').getAttribute('aria-sort'),
      )
      .toBe('descending')
    const rows = page.getByRole('table', { name: 'items list', exact: true }).getByRole('row')
    await expect(rows.nth(1)).toContainText('Cloak of Night')
    await page.getByRole('searchbox', { name: 'Search items', exact: true }).focus()
    await page.keyboard.press('ArrowUp')
    await expect(rows.nth(3)).toBeFocused()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(rows.nth(3)).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.goto('/resources/items')
    await page.setViewportSize({ width: 375, height: 800 })
    await expect(page.getByRole('columnheader', { name: /Slot/ })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: /Pack/ })).toHaveCount(0)
    await expect(page.getByRole('columnheader', { name: /Raid/ })).toHaveCount(0)
    const chipGroups = page.locator('.filter-chip-group')
    await expect(chipGroups.first().getByRole('button', { name: 'Set', exact: true })).toBeVisible()
    const firstGroup = await chipGroups.nth(0).boundingBox()
    const secondGroup = await chipGroups.nth(1).boundingBox()
    expect(firstGroup).not.toBeNull()
    expect(secondGroup).not.toBeNull()
    expect((secondGroup?.y ?? 0) > (firstGroup?.y ?? 0)).toBe(true)
    await page.getByRole('button', { name: 'Pack', exact: true }).click()
    const picker = page.getByRole('group', { name: 'Pack picker', exact: true })
    const pickerBox = await picker.boundingBox()
    expect(pickerBox).not.toBeNull()
    expect(pickerBox?.x ?? -1).toBeGreaterThanOrEqual(0)
    expect((pickerBox?.x ?? 0) + (pickerBox?.width ?? 0)).toBeLessThanOrEqual(375)
  })
}

test('sorts every ledger column with the signed sort field', async ({ page }) => {
  const itemRequests: URL[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/v1/items') itemRequests.push(url)
  })
  await page.goto('/resources/items')
  await expect(page.getByRole('columnheader', { name: 'ML', exact: true })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await expect
    .poll(() => itemRequests.at(-1)?.searchParams.getAll('sort'))
    .toEqual(['-minimum_level', 'name'])
  await page.getByRole('columnheader', { name: 'ML', exact: true }).click()
  await expect
    .poll(() => itemRequests.at(-1)?.searchParams.getAll('sort'))
    .toEqual(['minimum_level', 'name'])
  expect(itemRequests.at(-1)?.searchParams.has('order')).toBe(false)
  await page.getByRole('columnheader', { name: 'ML', exact: true }).click()
  await expect(page.getByRole('columnheader', { name: 'ML', exact: true })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await expect(
    page.getByRole('table', { name: 'items list', exact: true }).getByRole('row').nth(1),
  ).toContainText('Cloak of Night')
  for (const [label, sortFields] of [
    ['Name', ['name']],
    ['Slot', ['slot', 'name']],
    ['Pack', ['pack', 'name']],
    ['Raid', ['-is_raid', 'name']],
    ['Rare', ['-is_rare', 'name']],
  ] as const) {
    await page.getByRole('columnheader', { name: label, exact: true }).click()
    await expect.poll(() => itemRequests.at(-1)?.searchParams.getAll('sort')).toEqual(sortFields)
    expect(itemRequests.at(-1)?.searchParams.has('order')).toBe(false)
  }
})

test('keeps a filter and its results after visiting Build overview', async ({ page }) => {
  const itemRequests: URL[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/v1/items') itemRequests.push(url)
  })
  await page.route('**/v1/items?*', async (route) => {
    const parameters = new URL(route.request().url()).searchParams
    const listedItems =
      parameters.get('rare') === 'true' ? items.filter((item) => item.is_rare) : items
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        total: listedItems.length,
        limit: 200,
        offset: 0,
        items: listedItems,
      }),
    })
  })
  await page.goto('/resources/items')
  await page.getByRole('button', { name: 'Rare only', exact: true }).click()
  await expect(page.locator('.resources-result-count')).toHaveText('1 result')
  await expect(page.getByRole('row', { name: /Ring of Spell Storing/ })).toBeVisible()
  const parametersBeforeLeaving = itemRequests.at(-1)?.searchParams.toString()

  await page.getByRole('link', { name: 'Build overview', exact: true }).click()
  await expect(page).toHaveURL(/\/overview$/)
  await page.getByRole('link', { name: 'Resources', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Rare only', exact: true })).toHaveClass(/selected/)
  await expect(page.locator('.resources-result-count')).toHaveText('1 result')
  await expect(page.getByRole('row', { name: /Ring of Spell Storing/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /Bloodstone/ })).toHaveCount(0)
  expect(itemRequests.at(-1)?.searchParams.toString()).toBe(parametersBeforeLeaving)
})

test('dragging a header label reorders while clicking sorts and dragging its full-height grip resizes', async ({
  page,
}) => {
  await page.goto('/resources/items')
  const headers = page
    .getByRole('table', { name: 'items list', exact: true })
    .getByRole('columnheader')
  const mlHeader = page.locator('.ledger-header-cell[data-column-key="ml"]')
  const labelBox = await mlHeader.locator('.ledger-header-label').boundingBox()
  const slotBox = await page.locator('.ledger-header-cell[data-column-key="slot"]').boundingBox()
  expect(labelBox).not.toBeNull()
  expect(slotBox).not.toBeNull()
  await page.mouse.move(labelBox!.x + labelBox!.width / 2, labelBox!.y + labelBox!.height / 2)
  await page.mouse.down()
  await page.mouse.move(slotBox!.x + slotBox!.width * 0.75, slotBox!.y + slotBox!.height / 2, {
    steps: 8,
  })
  await page.mouse.up()
  await expect(page.locator('.ledger-header-cell--dragging')).toHaveCount(0)
  await expect
    .poll(() =>
      headers.evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-column-key'))),
    )
    .toEqual(['name', 'slot', 'ml', 'pack', 'raid', 'rare'])

  await expect(async () => {
    if ((await mlHeader.getAttribute('aria-sort')) !== 'descending') await mlHeader.click()
    await expect(mlHeader).toHaveAttribute('aria-sort', 'descending', { timeout: 300 })
  }).toPass({ timeout: 5000 })
  const grip = page.getByRole('separator', { name: 'Resize ML', exact: true })
  const headerBox = await mlHeader.boundingBox()
  const gripBox = await grip.boundingBox()
  expect(headerBox).not.toBeNull()
  expect(gripBox).not.toBeNull()
  expect(gripBox!.y).toBeCloseTo(headerBox!.y, 0)
  expect(gripBox!.height).toBeCloseTo(headerBox!.height, 0)
  expect(gripBox!.width).toBeGreaterThanOrEqual(12)
  await page.mouse.move(gripBox!.x + gripBox!.width / 2, gripBox!.y + 2)
  await page.mouse.down()
  await page.mouse.move(gripBox!.x + gripBox!.width / 2 - 10, gripBox!.y + 2, { steps: 4 })
  await page.mouse.up()
  await expect
    .poll(async () => (await mlHeader.boundingBox())?.width)
    .toBeGreaterThan(headerBox!.width)
  await expect(mlHeader).toHaveAttribute('aria-sort', 'descending')
  await expect
    .poll(() =>
      headers.evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-column-key'))),
    )
    .toEqual(['name', 'slot', 'ml', 'pack', 'raid', 'rare'])
})

test('the header is one keyboard stop for sorting and moving columns', async ({ page }) => {
  await page.goto('/resources/items')
  async function waitForKeyboardSensor(): Promise<void> {
    await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  }
  const table = page.getByRole('table', { name: 'items list', exact: true })
  const headers = table.getByRole('columnheader')
  const name = headers.filter({ hasText: 'Name' })
  const ml = page.locator('.ledger-header-cell[data-column-key="ml"]')
  const slot = page.locator('.ledger-header-cell[data-column-key="slot"]')
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('.filter-chip-row .filter-chip').first()).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.locator('.filter-chip-row .filter-chip').last()).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(name).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(ml).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(ml).toHaveAttribute('aria-sort', 'ascending')
  await page.keyboard.press('Space')
  await expect(ml).toHaveAttribute('aria-sort', 'descending')
  await page.keyboard.press('Tab')
  await expect(table.getByRole('row').nth(1)).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(ml).toBeFocused()
  await page.keyboard.press('Shift+ArrowLeft')
  await expect(ml).toBeFocused()
  await expect(headers.first()).toHaveAttribute('data-column-key', 'ml')
  await expect(table.getByTestId('ledger-header-announcement')).toContainText('ML moved')
  await page.keyboard.press('m')
  await expect(ml).toHaveClass(/ledger-header-cell--dragging/)
  await waitForKeyboardSensor()
  await page.keyboard.press('ArrowRight')
  await expect(name).toHaveClass(/ledger-header-cell--over/)
  await expect(async () => {
    if (await ml.evaluate((header) => header.classList.contains('ledger-header-cell--dragging'))) {
      await page.keyboard.press('Space')
    }
    await expect(ml).not.toHaveClass(/ledger-header-cell--dragging/, { timeout: 300 })
    await expect(headers.nth(1)).toHaveAttribute('data-column-key', 'ml', { timeout: 300 })
  }).toPass({ timeout: 5000 })
  await page.keyboard.press('m')
  await expect(ml).toHaveClass(/ledger-header-cell--dragging/)
  await waitForKeyboardSensor()
  await page.keyboard.press('ArrowRight')
  await expect(slot).toHaveClass(/ledger-header-cell--over/)
  await waitForKeyboardSensor()
  await expect(async () => {
    if (await ml.evaluate((header) => header.classList.contains('ledger-header-cell--dragging'))) {
      await page.keyboard.press('Escape')
    }
    await expect(ml).not.toHaveClass(/ledger-header-cell--dragging/, { timeout: 300 })
  }).toPass({ timeout: 5000 })
  await expect(headers.nth(1)).toHaveAttribute('data-column-key', 'ml')
  await expect(ml).toBeFocused()
})

test('sends all active filters in one item request and removes cleared parameters', async ({
  page,
}) => {
  const itemRequests: URL[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/v1/items') itemRequests.push(url)
  })
  await page.goto('/resources/items')
  await expect(page.getByRole('table', { name: 'items list', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Gear slot', exact: true }).click()
  await page.getByRole('option', { name: 'Back', exact: true }).click()
  await page.getByRole('option', { name: 'Ring', exact: true }).click()
  await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
  const bonusesPicker = page.getByRole('group', { name: 'Bonuses picker', exact: true })
  await expect(bonusesPicker.getByRole('button', { name: 'Any', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const requestsBeforeMatch = itemRequests.length
  const parametersBeforeMatch = itemRequests.at(-1)?.searchParams.toString()
  await bonusesPicker.getByRole('button', { name: 'All', exact: true }).click()
  await expect(bonusesPicker.getByRole('button', { name: 'All', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(itemRequests).toHaveLength(requestsBeforeMatch)
  expect(itemRequests.at(-1)?.searchParams.toString()).toBe(parametersBeforeMatch)
  await page.getByRole('option', { name: /Acid Absorption.*Stat/ }).click()
  await page.getByRole('option', { name: /Alignment Absorption.*Stat/ }).click()
  await expect.poll(() => itemRequests.at(-1)?.searchParams.get('bonus_match')).toBe('all')
  await page.getByRole('checkbox', { name: 'Include set bonuses', exact: true }).check()
  await page.getByRole('button', { name: 'Bonuses', exact: true }).click()
  await page.getByRole('button', { name: 'Pack', exact: true }).click()
  await page.getByRole('option', { name: 'Shadowfell', exact: true }).click()
  await page.getByRole('option', { name: 'Vault of Night', exact: true }).click()
  await page.getByRole('button', { name: 'Pack', exact: true }).click()
  await page.getByRole('button', { name: 'Raid', exact: true }).click()
  await page.getByRole('option', { name: /The Raid/ }).click()
  await page.getByRole('option', { name: /Another Raid/ }).click()
  await page.getByRole('button', { name: 'Raid', exact: true }).click()
  await page.getByRole('button', { name: 'Minimum level', exact: true }).click()
  await page.getByRole('spinbutton', { name: 'Min ML', exact: true }).fill('20')
  await page.getByRole('spinbutton', { name: 'Max ML', exact: true }).fill('32')
  await page.getByRole('spinbutton', { name: 'Max ML', exact: true }).press('Enter')
  await page.getByRole('button', { name: 'Rare only', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).fill('torc')
  await expect.poll(() => itemRequests.at(-1)?.searchParams.get('q')).toBe('torc')
  const finalParameters = Object.fromEntries(
    [...itemRequests.at(-1)!.searchParams].filter(
      ([key]) => !['slot', 'pack', 'quest', 'bonus'].includes(key),
    ),
  )
  expect(finalParameters).toEqual({
    q: 'torc',
    min_level: '20',
    max_level: '32',
    bonus_match: 'all',
    include_set_bonuses: 'true',
    include_crafting: 'true',
    include_random_effects: 'true',
    rare: 'true',
    limit: '200',
    offset: '0',
  })
  expect(itemRequests.at(-1)!.searchParams.getAll('bonus')).toEqual([
    'Acid Absorption',
    'Alignment Absorption',
  ])
  expect(itemRequests.at(-1)!.searchParams.getAll('slot')).toEqual(['Back', 'Ring'])
  expect(itemRequests.at(-1)!.searchParams.getAll('pack')).toEqual(['Shadowfell', 'Vault of Night'])
  expect(itemRequests.at(-1)!.searchParams.getAll('quest')).toEqual(['test-7', 'test-8'])
  expect(
    itemRequests.filter((url) => Object.fromEntries(url.searchParams).q === 'torc'),
  ).toHaveLength(1)
  await page.getByRole('button', { name: 'Show applied, 10', exact: true }).click()
  await page.getByRole('button', { name: 'Remove Gear slot: Back', exact: true }).click()
  await expect.poll(() => itemRequests.at(-1)?.searchParams.getAll('slot')).toEqual(['Ring'])
  expect(itemRequests.at(-1)?.searchParams.getAll('bonus')).toEqual([
    'Acid Absorption',
    'Alignment Absorption',
  ])
  expect(new Set(itemRequests.map((url) => url.search)).size).toBe(itemRequests.length)
})

test('loads the next 200 items near the virtual list end without resetting scroll', async ({
  page,
}) => {
  const pagedItems = Array.from({ length: 201 }, (_, index) => ({
    ...items[0],
    slug: `test-${index + 1}`,
    name: `Item ${String(index + 1).padStart(3, '0')}`,
  }))
  const offsets: number[] = []
  await page.route(/\/v1\/items\?/, async (route) => {
    const url = new URL(route.request().url())
    const offset = Number(url.searchParams.get('offset'))
    offsets.push(offset)
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        total: pagedItems.length,
        limit: 200,
        offset,
        items: pagedItems.slice(offset, offset + 200),
      }),
    })
  })
  await page.goto('/resources/items')
  await expect(page.locator('.resources-result-count')).toHaveText('201 results')
  expect(offsets).toEqual([0])
  const ledgerBody = page.locator('.ledger-body')
  await ledgerBody.evaluate((element) => element.scrollTo(0, element.scrollHeight))
  const scrollTopBeforeAppend = await ledgerBody.evaluate((element) => element.scrollTop)
  await expect.poll(() => offsets).toEqual([0, 200])
  expect(await ledgerBody.evaluate((element) => element.scrollTop)).toBeGreaterThanOrEqual(
    scrollTopBeforeAppend,
  )
  await ledgerBody.evaluate((element) => element.scrollTo(0, element.scrollHeight))
  await expect(page.getByRole('row', { name: /Item 201/ })).toBeVisible()
  expect(await ledgerBody.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
})

test('a new tab keeps filters, sort and column layout but starts with an empty search', async ({
  page,
  context,
}) => {
  await page.goto('/resources/items')
  await page.getByRole('button', { name: 'Rare only', exact: true }).click()
  const nameHeader = page.locator('.ledger-header-cell[data-column-key="name"]')
  await expect(async () => {
    if ((await nameHeader.getAttribute('aria-sort')) !== 'ascending') await nameHeader.click()
    await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending', { timeout: 300 })
  }).toPass({ timeout: 5000 })

  const mlHeader = page.locator('.ledger-header-cell[data-column-key="ml"]')
  const grip = page.getByRole('separator', { name: 'Resize ML', exact: true })
  const gripBox = await grip.boundingBox()
  expect(gripBox).not.toBeNull()
  await page.mouse.move(gripBox!.x + gripBox!.width / 2, gripBox!.y + 2)
  await page.mouse.down()
  await page.mouse.move(gripBox!.x + gripBox!.width / 2 - 10, gripBox!.y + 2, { steps: 4 })
  await page.mouse.up()
  const resizedWidth = (await mlHeader.boundingBox())!.width

  await mlHeader.focus()
  await page.keyboard.press('Shift+ArrowLeft')
  await expect(page.locator('.ledger-header-cell').first()).toHaveAttribute('data-column-key', 'ml')
  await page.getByRole('searchbox', { name: 'Search items', exact: true }).fill('ring')

  await page.close()
  const reopenedPage = await context.newPage()
  await reopenedPage.goto('/resources/items')

  await expect(reopenedPage.getByRole('button', { name: 'Rare only', exact: true })).toHaveClass(
    /selected/,
  )
  await expect(reopenedPage.locator('.ledger-header-cell[data-column-key="name"]')).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await expect(reopenedPage.locator('.ledger-header-cell').first()).toHaveAttribute(
    'data-column-key',
    'ml',
  )
  const restoredWidth = (await reopenedPage
    .locator('.ledger-header-cell[data-column-key="ml"]')
    .boundingBox())!.width
  expect(Math.abs(restoredWidth - resizedWidth)).toBeLessThanOrEqual(1)
  await expect(
    reopenedPage.getByRole('searchbox', { name: 'Search items', exact: true }),
  ).toHaveValue('')
})
