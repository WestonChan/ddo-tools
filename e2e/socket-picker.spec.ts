import { expect, test, type Locator, type Page } from '@playwright/test'
import {
  auditFocusedRing,
  captureRestGeometry,
  platformTextLayoutClearanceTolerance,
} from './focusRingAudit'
import { tokenColor } from './appearance'
import { auditDetailOverflow } from './detailLineAudit'
import { expectWholeRowRing } from './scrolledRowRing'
import { openItemWithPick } from './pickedItemPage'
import ethereal from '../src/features/resources/queries/fixtures/set-ethereal.json' with { type: 'json' }
import bracers from '../src/features/resources/queries/fixtures/item-legendary-green-steel-bracers.json' with { type: 'json' }
import tierOne from '../src/features/resources/queries/fixtures/augments-legendary-greensteel-equipment-tier-one.json' with { type: 'json' }
import tierTwo from '../src/features/resources/queries/fixtures/augments-legendary-greensteel-equipment-tier-two.json' with { type: 'json' }
import tierThree from '../src/features/resources/queries/fixtures/augments-legendary-greensteel-equipment-tier-three.json' with { type: 'json' }
import capturedWrath from '../src/features/resources/queries/fixtures/item-legendary-stygian-wrath.json' with { type: 'json' }
import wrathOptions from '../src/features/resources/queries/fixtures/options-nearly-finished-legendary-stygian-wrath.json' with { type: 'json' }
import everyItemOptions from '../src/features/resources/queries/fixtures/options-nearly-finished-legendary-resplendant-fury-every-item.json' with { type: 'json' }

async function openBlueChoices(
  page: Page,
): Promise<{ row: Locator; picker: Locator; choice: Locator }> {
  await page.goto('/dev/components')
  const row = page.locator(
    '.component-gallery__specimen:has(h3:text-is("Filled socket choices")) .detail-card--pane [data-row-key="socket-0"]',
  )
  await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await row.press('Enter')
  const picker = page.getByRole('group', { name: 'Blue Augment Slot choices', exact: true })
  await expect(picker.getByRole('searchbox')).toBeFocused()
  const choice = picker.locator('.resources-socket-choice').filter({ hasText: 'Blue Warding Gem' })
  await expect(choice).toBeVisible()
  return { row, picker, choice }
}

test('Alt from search pins a choice link until Escape returns to the list', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const { row, picker } = await openBlueChoices(page)
  const search = picker.getByRole('searchbox')
  const name = picker
    .locator('.resources-choice-heading .resources-hover-anchor')
    .filter({ hasText: 'Unverified Skill Gem' })
  await name.hover()
  const card = page.locator('.hover-card[data-kind="augment"]')
  await expect(card).toBeVisible()
  await expect(search).toBeFocused()
  await page.keyboard.press('Alt')
  await expect(card).toBeFocused()
  const link = card.locator('.resources-hover-effect-row .resources-hover-anchor').first()
  await link.hover()
  const detail = page.locator('.hover-card[data-kind="enchantment"]')
  await expect(detail).toBeVisible()
  await link.click()
  await expect(detail).toHaveCount(0)
  await expect(picker).toBeVisible()
  await expect(card).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  await expect(search).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(picker).toHaveCount(0)
  await expect(row).toBeFocused()
})

test('leaving the browser closes the hovered choice card', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const { choice } = await openBlueChoices(page)
  await choice.locator('.resources-choice-heading .resources-hover-anchor').hover()
  const card = page.locator('.hover-card[data-kind="augment"]')
  await expect(card).toBeVisible()
  await page.mouse.move(-1, -1)
  await expect(card).toHaveCount(0)
})

for (const key of ['End', 'PageDown']) {
  test(`a key scroll with ${key} keeps a still mouse from opening the Bug hint`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 350 })
    const { choice, picker } = await openBlueChoices(page)
    const name = picker.locator('.resources-choice-heading .resources-hover-anchor').first()
    const card = page.locator('.hover-card[data-kind="augment"]')
    const mark = picker.locator('.resources-note-marker')
    await page.evaluate(() => document.fonts.ready)
    await page.clock.install()
    const first = picker.locator('.resources-socket-choice').first()
    const options = picker.locator('.resources-socket-options')
    const scroll = await options.evaluate((element) => element.scrollHeight - element.clientHeight)
    const note = (await mark.boundingBox())!
    const heading = (await name.boundingBox())!
    const x = note.x + note.width / 2
    const y =
      (Math.max(heading.y, note.y - scroll) +
        Math.min(heading.y + heading.height, note.y + note.height - scroll)) /
      2
    if (key === 'PageDown') {
      await page.keyboard.press('ArrowDown')
      await expect(first).toBeFocused()
      await expect(card).toContainText('Unverified Skill Gem')
    }
    await page.mouse.move(x, y)
    await expect(
      picker.locator('.resources-choice-heading .resources-hover-anchor:hover'),
    ).toHaveText('Unverified Skill Gem')
    await expect(card).toContainText('Unverified Skill Gem')
    if (key === 'End') {
      await page.keyboard.press('ArrowDown')
      await expect(first).toBeFocused()
    } else {
      await page.keyboard.press('Escape')
      await expect(card).toHaveCount(0)
    }
    await page.keyboard.press(key)
    if (key === 'End') await expect(choice).toBeFocused()
    await expect(picker.locator('.resources-note-marker:hover')).toHaveCount(1)
    await page.clock.runFor(500)
    expect(await page.getByRole('tooltip').count()).toBe(0)
    if (key === 'End') await expect(card).toContainText('Blue Warding Gem')
    else await expect(card).toHaveCount(0)
  })
}

test('Down keeps the whole choice ring in a short list at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 })
  const { picker } = await openBlueChoices(page)
  const choices = picker.locator('.resources-socket-choice')
  const options = picker.locator('.resources-socket-options')
  await page.evaluate(() => document.fonts.ready)
  await options.evaluate((scroller) => {
    scroller.style.maxHeight = '110px'
  })
  for (const choice of await choices.all()) {
    await page.keyboard.press('ArrowDown')
    await expect(choice).toBeFocused()
    await expectWholeRowRing(choice, '.resources-socket-options')
  }
  expect(await options.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
})

test('a choice name matches the picked link, leaves the row untinted and picks on click', async ({
  page,
}) => {
  const { row, choice, picker } = await openBlueChoices(page)
  const picked = page.locator(
    '.component-gallery__specimen:has(h3:text-is("Filled socket choices")) .detail-card--pane [data-row-key="socket-0/effect-0"] .resources-hover-anchor',
  )
  const name = choice.locator('.resources-choice-heading .resources-hover-anchor')
  const background = await choice.evaluate((element) => getComputedStyle(element).backgroundColor)
  const style = (element: Element): string[] => {
    const { color, textDecorationLine, textDecorationColor } = getComputedStyle(element)
    return [color, textDecorationLine, textDecorationColor]
  }
  await expect(name).toHaveCount(1)
  const normal = await picked.evaluate(style)
  expect(await name.evaluate(style)).toEqual(normal)
  expect(normal[1]).toBe('underline')
  await name.hover()
  await expect(page.locator('.hover-card[data-kind="augment"]')).toBeVisible()
  await expect(name).toHaveCSS('text-decoration-color', normal[0])
  await expect(choice).toHaveCSS('background-color', background)
  await name.click()
  await expect(picker).toHaveCount(0)
  await expect(row).toContainText('Blue Warding Gem')
})

for (const width of [1440, 375]) {
  test(`Where it sits at ${width}px keeps the pointed choice clear`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const { picker } = await openBlueChoices(page)
    const choice = picker
      .locator('.resources-socket-choice')
      .filter({ hasText: 'Unverified Skill Gem' })
    const parts = choice.locator('.resources-hover-anchor')
    await expect(parts).toHaveCount(2)
    const card = page.locator('.hover-card:not(.hover-card--preview)')
    for (const part of await parts.all()) {
      await part.hover({ position: { x: 5, y: 5 } })
      await expect(card.locator('.detail-card__name')).toBeVisible()
      const anchor = (await choice.boundingBox())!
      const menu = (await picker.boundingBox())!
      const box = (await card.boundingBox())!
      if (width === 1440) {
        expect(box.x >= menu.x + menu.width || box.x + box.width <= menu.x).toBe(true)
        expect(box.y).toBeCloseTo(menu.y, 0)
      } else {
        expect
          .soft(
            box.y >= anchor.y + anchor.height || box.y + box.height <= anchor.y,
            JSON.stringify({ box, anchor }),
          )
          .toBe(true)
      }
      await page.mouse.move(0, 0)
      await expect(card).toHaveCount(0)
    }
  })
}

test.describe('touch choices', () => {
  test.use({ hasTouch: true })
  test('a touch tap picks without opening a choice card', async ({ page }) => {
    await page.clock.install()
    const { row, picker, choice } = await openBlueChoices(page)
    await choice.scrollIntoViewIfNeeded()
    await page.evaluate(() => {
      const opened = new MutationObserver((records) => {
        for (const { addedNodes } of records)
          if (
            [...addedNodes].some(
              (node) => node instanceof Element && node.matches('[data-hover-card]'),
            )
          )
            document.body.dataset.openedCard = 'yes'
      })
      opened.observe(document.body, { childList: true, subtree: true })
    })
    const session = await page.context().newCDPSession(page)
    const box = (await choice
      .locator('.resources-choice-heading .resources-hover-anchor')
      .boundingBox())!
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + 2, y }],
    })
    await page.clock.runFor(200)
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(row).toContainText('Blue Warding Gem')
    await expect(picker).toHaveCount(0)
    await page.clock.runFor(500)
    await expect(page.locator('body')).not.toHaveAttribute('data-opened-card', 'yes')
  })
})

test('a still mouse opens no card as choices open, scroll and resize', async ({ page }) => {
  await page.clock.install()
  await page.setViewportSize({ width: 375, height: 450 })
  await page.goto('/dev/components')
  const row = page.locator(
    '.component-gallery__specimen:has(h3:text-is("Every choice shape")) .detail-card--pane [data-row-key="socket-0"]',
  )
  await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await row.press('Enter')
  const options = page.locator('.resources-socket-options')
  const line = options.locator('.resources-effect-line .resources-hover-anchor').first()
  await expect(line).toBeVisible()
  const box = (await line.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.keyboard.press('Escape')
  await expect(options).toHaveCount(0)
  await page.mouse.move(x, y)
  await row.press('Enter')
  await expect(line).toBeVisible()
  await expect(options.locator('.resources-effect-line .resources-hover-anchor:hover')).toHaveCount(
    1,
  )
  const card = page.locator('.hover-card:not(.hover-card--preview)')
  await page.clock.runFor(500)
  await expect(card).toHaveCount(0)
  await options.evaluate((element) => (element.scrollTop = element.scrollHeight))
  await expect.poll(() => options.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  await page.setViewportSize({ width: 390, height: 450 })
  await page.clock.runFor(500)
  await expect(card).toHaveCount(0)
  await options.evaluate((element) => (element.scrollTop = 0))
  await expect(options.locator('.resources-effect-line .resources-hover-anchor:hover')).toHaveCount(
    1,
  )
  await page.clock.runFor(500)
  await expect(card).toHaveCount(0)
})

async function menuAppearance(menu: Locator): Promise<{
  frame: string[]
  block: string[] | null
  field: string[] | null
}> {
  return menu.evaluate((element) => {
    const frame = getComputedStyle(element)
    const searchBlock = element.querySelector('.combobox-search-wrap')
    const searchField = element.querySelector('.combobox-search')
    const block = searchBlock && getComputedStyle(searchBlock)
    const field = searchField && getComputedStyle(searchField)
    return {
      frame: [
        frame.borderColor,
        frame.borderWidth,
        frame.borderRadius,
        frame.backgroundColor,
        frame.boxShadow,
      ],
      block: block && [block.padding, block.borderBottomColor, block.borderBottomWidth],
      field: field && [field.height, field.borderColor, field.borderWidth, field.backgroundColor],
    }
  })
}

for (const theme of ['dark', 'light']) {
  test(`choice lists share the filter menu frame and search field in ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript((theme) => localStorage.setItem('theme', theme), theme)
    await page.goto('/dev/components')
    const filters = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Every chip', exact: true }),
    })
    await filters.getByRole('button', { name: 'Bonuses', exact: true }).click()
    const filterMenu = page.locator('.combobox-menu')
    await expect(filterMenu).toBeVisible()
    const appearance = await menuAppearance(filterMenu)
    await page.keyboard.press('Escape')
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Filled socket choices', exact: true }),
    })
    await specimen.locator('.detail-card--pane [data-row-key="socket-0"]').click()
    const picker = page.getByRole('group', { name: 'Blue Augment Slot choices', exact: true })
    await expect(picker).toBeVisible()
    expect(await menuAppearance(picker)).toEqual(appearance)
  })
}

for (const width of [1440, 375]) {
  test(`clearing a choice preserves value and arrow positions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Filled socket choices', exact: true }),
    })
    const row = specimen.locator('.detail-card--pane [data-row-key="socket-0"]')
    await row.scrollIntoViewIfNeeded()
    const positions = async (): Promise<number[]> =>
      row.evaluate((element) => [
        element.querySelector('.ledger-cell--right')!.getBoundingClientRect().right,
        element.querySelector('.fold-arrow')!.getBoundingClientRect().right,
      ])
    const before = await positions()
    const clear = row.getByRole('button', { name: /^Clear Blue Augment Slot:/ })
    const rowBox = (await row.boundingBox())!
    const clearBox = (await clear.boundingBox())!
    const arrowBox = (await row.locator('.fold-arrow').boundingBox())!
    const rowEnd = rowBox.x + rowBox.width
    expect(rowEnd - clearBox.x - clearBox.width).toBeCloseTo(14, 1)
    expect(rowEnd - clearBox.x).toBeCloseTo(32, 1)
    expect(rowEnd - arrowBox.x).toBeLessThanOrEqual(8)
    await row.focus()
    await page.evaluate(captureRestGeometry)
    await page.keyboard.press('Tab')
    await expect(clear).toBeFocused()
    expect(
      (await page.evaluate(auditFocusedRing, platformTextLayoutClearanceTolerance)).issues,
    ).toEqual([])
    await clear.click()
    await expect(row).toBeFocused()
    await expect(row).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('.resources-socket-picker')).toHaveCount(0)
    expect(await positions()).toEqual(before)
    await row.click()
    const picker = page.getByRole('group', { name: 'Blue Augment Slot choices', exact: true })
    await picker.getByRole('button', { name: /Blue Skill Gem/ }).click()
    expect(await positions()).toEqual(before)
    await row.click()
    await expect(picker).toBeVisible()
    await clear.click()
    await expect(picker).toHaveCount(0)
    await expect(row).toBeFocused()
    expect(await positions()).toEqual(before)
  })
  test(`choice list search focus ring remains clear at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Colour socket', exact: true }),
    })
    const row = specimen.locator('.detail-card--pane [data-row-key="socket-0"]')
    await row.focus()
    await row.press('Enter')
    const picker = page.getByRole('group', { name: 'Blue Augment Slot choices', exact: true })
    await expect(picker.getByRole('searchbox')).toBeFocused()
    await expect(picker.locator('.resources-socket-choice').first()).toBeVisible()
    const search = picker.getByRole('searchbox')
    await expect(search).toBeFocused()
    const fieldRing = await search.evaluate((element) => {
      const field = element.closest('.combobox-search')!
      const bounds = field.getBoundingClientRect()
      const ring = getComputedStyle(field, '::after')
      const menu = field.closest('.resources-socket-picker')!
      const frame = menu.getBoundingClientRect()
      const block = field.closest('.combobox-search-wrap')!.getBoundingClientRect()
      return {
        content: ring.content,
        width: Number.parseFloat(ring.borderTopWidth),
        clearances: [
          bounds.left + Number.parseFloat(ring.left) - frame.left - menu.clientLeft,
          bounds.top + Number.parseFloat(ring.top) - frame.top - menu.clientTop,
          frame.left +
            menu.clientLeft +
            menu.clientWidth -
            bounds.right +
            Number.parseFloat(ring.right),
          block.bottom - bounds.bottom + Number.parseFloat(ring.bottom) - 1,
        ],
      }
    })
    expect(fieldRing.content).not.toBe('none')
    expect(fieldRing.width).toBeGreaterThanOrEqual(2)
    for (const clearance of fieldRing.clearances)
      expect(clearance).toBeGreaterThanOrEqual(3 - platformTextLayoutClearanceTolerance)
    await picker.locator('.resources-socket-options').evaluate((element) => {
      const options = element as HTMLElement
      options.style.overflowY = 'scroll'
      options.style.scrollbarGutter = 'stable'
      options.style.maxHeight = '160px'
    })
    const choice = picker.locator('.resources-socket-choice').first()
    await page.keyboard.press('Tab')
    await expect(choice).toBeFocused()
    await expectWholeRowRing(choice, '.resources-socket-options')
  })
}

for (const [width, layout] of [
  [1440, 'full'],
  [510, 'compact'],
  [375, 'stacked'],
] as const) {
  for (const placement of ['below', 'above']) {
    test(`choice lists follow the row and shared text lines ${placement} at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/dev/components')
      const specimen = page.locator('.component-gallery__specimen').filter({
        has: page.getByRole('heading', { name: 'Filled socket choices', exact: true }),
      })
      const row = specimen.locator('.detail-card--pane [data-row-key="socket-0"]')
      await row.evaluate((element, placement) => {
        const scroller = element.closest('.app-content')!
        scroller.scrollTop +=
          element.getBoundingClientRect().top - (placement === 'below' ? 150 : 760)
      }, placement)
      await row.hover()
      const before = await row.evaluate((element) => ({
        box: element.getBoundingClientRect().toJSON(),
        border: getComputedStyle(element).borderBottom,
        fill: getComputedStyle(element, '::before').backgroundColor,
      }))
      await row.click()
      const picker = page.getByRole('group', { name: 'Blue Augment Slot choices', exact: true })
      await expect(picker.locator('.resources-socket-choice').first()).toBeVisible()
      await page.mouse.move(0, 0)
      const bounds = (await row.boundingBox())!
      const menuBounds = (await picker.boundingBox())!
      expect(Math.abs(menuBounds.x - bounds.x)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(menuBounds.width - bounds.width)).toBeLessThanOrEqual(0.5)
      expect(
        placement === 'below'
          ? menuBounds.y - bounds.y - bounds.height
          : bounds.y - menuBounds.y - menuBounds.height,
      ).toBeCloseTo(4, 1)
      expect(
        await row.evaluate((element) => ({
          box: element.getBoundingClientRect().toJSON(),
          border: getComputedStyle(element).borderBottom,
          fill: getComputedStyle(element, '::before').backgroundColor,
        })),
      ).toEqual(before)
      const search = picker.getByRole('searchbox')
      await search.fill('Gem')
      await expect(picker.locator('.resources-choice-heading mark').first()).toHaveText('Gem')
      expect((await search.boundingBox())!.x - bounds.x).toBeCloseTo(48, 1)
      const pickedValue = specimen.locator(
        '.detail-card--pane [data-row-key="socket-0/effect-0"] .resources-effect-value',
      )
      await expect(pickedValue).toHaveCount(1)
      const valueAppearance = (value: Locator): Promise<string[]> =>
        value.evaluate((element) => {
          const { color, fontFamily, fontSize } = getComputedStyle(element)
          return [color, fontFamily, fontSize]
        })
      expect(await valueAppearance(picker.locator('.resources-effect-value').first())).toEqual(
        await valueAppearance(pickedValue),
      )
      const choices = picker.locator('.resources-socket-choice')
      for (const headingWidth of [undefined, 60, 52]) {
        if (headingWidth)
          await picker.locator('.resources-socket-options').evaluate((element, width) => {
            const options = element as HTMLElement
            options.style.overflowY = 'scroll'
            options.style.scrollbarGutter = 'stable'
            options.style.maxHeight = '40px'
            for (const name of options.querySelectorAll<HTMLElement>(
              '.resources-socket-choice__name',
            ))
              name.style.width = `${width}px`
          }, headingWidth)
        expect(await choices.evaluateAll(choiceLayoutIssues)).toEqual([])
        for (const choice of await choices.all()) {
          const name = choice.locator('.resources-choice-heading')
          expect((await name.boundingBox())!.x - bounds.x).toBeCloseTo(48, 1)
          if (headingWidth)
            expect(
              await name.evaluate((element) => {
                const range = document.createRange()
                range.selectNodeContents(element)
                return range.getClientRects().length
              }),
            ).toBeGreaterThan(1)
          for (const value of await choice.locator('.resources-effect-value').all()) {
            const valueBox = (await value.boundingBox())!
            const pickedValueBox = (await pickedValue.boundingBox())!
            expect(valueBox.x + valueBox.width).toBeCloseTo(
              pickedValueBox.x + pickedValueBox.width,
              1,
            )
          }
        }
      }
    })
  }
  for (const title of ['Every choice shape', 'Filled socket choices']) {
    test(`keyboard focus rings stay clear in ${title} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/dev/components')
      const pane = page.locator(
        `.component-gallery__specimen:has(h3:text-is("${title}")) .detail-card--pane`,
      )
      const slot = pane.locator('[data-row-key="socket-0"]')
      await slot.evaluate((row) => row.scrollIntoView({ block: 'center' }))
      await page.evaluate(() => document.fonts.ready)
      await expect(pane.locator('.resources-effect-ledger [data-column-layout]')).toHaveAttribute(
        'data-column-layout',
        layout,
      )
      await slot.press('Enter')
      const picker = page.locator('.resources-socket-picker')
      const choices = picker.locator('.resources-socket-choice')
      await expect(picker.getByRole('searchbox')).toBeFocused()
      await expect(picker.locator('[aria-pressed=true]')).toHaveCount(1)
      await expect(choices.locator('.resources-effect-line').first()).toBeVisible()
      const withoutLines = picker.locator(
        '.resources-socket-choice:not(:has(.resources-effect-line))',
      )
      await expect(withoutLines.first()).toBeVisible()
      await picker.evaluate((menu) => {
        for (let branch: Element = menu; branch.parentElement; branch = branch.parentElement) {
          for (const sibling of branch.parentElement.children)
            if (sibling !== branch && sibling instanceof HTMLElement)
              sibling.style.visibility = 'hidden'
        }
      })
      const options = picker.locator('.resources-socket-options')
      await options.evaluate((scroller) => {
        const heights = Array.from(
          scroller.children,
          (choice) => choice.getBoundingClientRect().height,
        )
        scroller.style.maxHeight = `${Math.ceil(Math.max(...heights)) + 16}px`
        scroller.style.scrollbarGutter = 'stable'
      })
      await page.evaluate(captureRestGeometry)
      for (const choice of await choices.all()) {
        await page.keyboard.press('Tab')
        await expect(choice).toBeFocused()
        const ring = await page.evaluate(auditFocusedRing, platformTextLayoutClearanceTolerance)
        expect.soft(ring.issues, ring.stop).toEqual([])
        if (await choice.and(withoutLines).count()) {
          expect(ring.focusedBandGaps, ring.stop).not.toBeNull()
          const { top, bottom } = ring.focusedBandGaps!
          expect(Math.abs(top - bottom), ring.stop).toBeLessThanOrEqual(1)
        }
        await expectWholeRowRing(choice, '.resources-socket-options')
      }
      expect(await options.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
    })
  }
}

function choiceLayoutIssues(choices: Element[]): string[] {
  const issues: string[] = []
  if (!choices.length) return ['no choices to measure']
  const pane = choices[0].closest('.detail-card--pane')!
  const list = choices[0].closest('.resources-socket-options')!
  const listStart = list.getBoundingClientRect().left + list.clientLeft
  const listEnd = listStart + list.clientWidth
  const ledger = pane.querySelector('.resources-effect-ledger [data-column-layout]')!
  const isStacked = ledger.getAttribute('data-column-layout') === 'stacked'
  const cardGaps = new Set<number>()
  if (isStacked) {
    for (const row of ledger.querySelectorAll('.ledger-row--nested')) {
      const above = row.previousElementSibling!.querySelector('.ledger-cell--primary')!
      const below = row.querySelector('.ledger-cell--primary')!
      cardGaps.add(
        parseFloat(getComputedStyle(above).paddingBottom) +
          parseFloat(getComputedStyle(below).paddingTop),
      )
    }
  }
  const nameStart = ledger
    .querySelector('.ledger-row--nested .resources-effect-name')!
    .getBoundingClientRect().left
  const typeStart = ledger
    .querySelector('.ledger-row--nested .resources-effect-type')!
    .getBoundingClientRect().left
  const valueEnd = ledger
    .querySelector('.ledger-row--nested .resources-effect-value')!
    .getBoundingClientRect().right
  const tolerance = 0.5
  const maxPadding = isStacked ? 6 : 4
  let widestLineGap = 0
  let narrowestChoiceGap = Infinity
  let previousBottom: number | undefined
  function lastBaseline(element: Element): number {
    const probe = document.createElement('span')
    probe.style.display = 'inline-block'
    element.append(probe)
    const baseline = probe.getBoundingClientRect().bottom
    probe.remove()
    return baseline
  }

  for (const choice of choices) {
    const heading = choice.querySelector('.resources-socket-choice__name')!
    const name = heading.querySelector('.resources-choice-heading')!
    const level = heading.querySelector('.resources-socket-choice__details')
    function check(isValid: boolean, problem: string): void {
      if (!isValid) issues.push(`${name.textContent}: ${problem}`)
    }
    const bounds = heading.getBoundingClientRect()
    if (level) {
      const range = document.createRange()
      range.selectNodeContents(name)
      const end = [...range.getClientRects()].at(-1)!
      range.selectNodeContents(level)
      const start = range.getBoundingClientRect()
      const gap = 8
      const hasRoom = end.right + gap + start.width <= bounds.right
      const expectedLeft = hasRoom ? end.right + gap : bounds.left
      const lineHeight = parseFloat(getComputedStyle(heading).lineHeight)
      const expectedBaseline = lastBaseline(hasRoom ? name : heading)
      check(start.top > end.top + lineHeight / 2 === !hasRoom, 'level on the wrong line')
      check(
        Math.abs(start.left - expectedLeft) <= tolerance,
        `level starts at ${start.left} instead of ${expectedLeft}`,
      )
      check(Math.abs(lastBaseline(level) - expectedBaseline) <= tolerance, 'level off its baseline')
      check(start.height <= lineHeight + 1, 'split level')
      check(!heading.querySelector('.separated-facts__separator'), 'line before the level')
    }
    for (const line of choice.children) {
      const style = getComputedStyle(line)
      const lineHeight =
        parseFloat(style.fontSize) * parseFloat(style.getPropertyValue('--lh-dense'))
      const textCenters: number[] = []
      const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
      const range = document.createRange()
      const box = line.getBoundingClientRect()
      while (walker.nextNode()) {
        range.selectNodeContents(walker.currentNode)
        for (const rect of range.getClientRects())
          if (rect.width && rect.height) textCenters.push((rect.top + rect.bottom) / 2)
      }
      const textHeight = Math.max(...textCenters) - Math.min(...textCenters) + lineHeight
      check(box.height <= textHeight + 1, `extra height on ${line.textContent}`)
    }
    if (previousBottom !== undefined) {
      const gap = bounds.top - previousBottom
      check(gap <= 2 * maxPadding + tolerance, `${gap}px between choices`)
      narrowestChoiceGap = Math.min(narrowestChoiceGap, gap)
    }
    let lineBottom = bounds.bottom
    for (const line of choice.querySelectorAll('.resources-effect-line')) {
      const box = line.getBoundingClientRect()
      const lineGap = box.top - lineBottom
      if (isStacked)
        check(
          cardGaps.size === 1 && cardGaps.has(lineGap),
          `line gap ${lineGap}px differs from card gap ${[...cardGaps]}px`,
        )
      widestLineGap = Math.max(widestLineGap, lineGap)
      lineBottom = box.bottom
      for (const cell of line.children) {
        const { left, right } = cell.getBoundingClientRect()
        check(
          left >= listStart - tolerance && right <= listEnd + tolerance,
          `${cell.textContent} spans ${left}–${right} outside the list at ${listStart}–${listEnd}`,
        )
      }
      const effectName = line.querySelector('.resources-effect-name')!
      check(
        Math.abs(effectName.getBoundingClientRect().left - nameStart) <= tolerance,
        'name off the card column',
      )
      const type = line.querySelector('[data-effect-line-part="type"] > *')
      const value = line.querySelector('[data-effect-line-part="value"] > *')
      if (type && !(isStacked && type.matches('.resources-bonus-empty')))
        check(
          Math.abs(type.getBoundingClientRect().left - typeStart) <= tolerance,
          'type off the card column',
        )
      if (value)
        check(
          Math.abs(value.getBoundingClientRect().right - valueEnd) <= tolerance,
          'value off the card column',
        )
    }
    const row = choice.getBoundingClientRect()
    check(bounds.top - row.top <= maxPadding + tolerance, 'extra padding above choice')
    check(row.bottom - lineBottom <= maxPadding + tolerance, 'extra padding below choice')
    previousBottom = lineBottom
  }
  if ((!isStacked && widestLineGap > 2) || widestLineGap >= narrowestChoiceGap)
    issues.push(`${widestLineGap}px between lines, ${narrowestChoiceGap}px between choices`)
  return issues
}

async function resizeChoiceColumn(
  page: Page,
  column: 'Type' | 'Value',
): Promise<{
  table: Locator
  cell: Locator
  resizedWidth: number
}> {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/dev/components')
  const pane = page.locator(
    '.component-gallery__specimen:has(h3:text-is("Filled socket choices")) .detail-card--pane',
  )
  const table = pane.getByRole('table', { name: 'Enchantments', exact: true })
  const value = table.getByRole('columnheader', { name: 'Value', exact: true })
  const grip = table.getByRole('separator', { name: `Resize ${column}`, exact: true })
  await grip.scrollIntoViewIfNeeded()
  await page.evaluate(() => document.fonts.ready)
  if (column === 'Value') await value.press('Shift+ArrowLeft')
  await expect(table.getByRole('columnheader').nth(1)).toHaveAccessibleName(column)
  const cell = table.locator('.ledger-row--nested').first().getByRole('cell').nth(1)
  const originalWidth = (await cell.boundingBox())!.width
  const box = (await grip.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 100, y, { steps: 4 })
  await page.mouse.up()
  await expect.poll(async () => (await cell.boundingBox())!.width).toBeGreaterThan(originalWidth)
  const resizedWidth = (await cell.boundingBox())!.width

  return { table, cell, resizedWidth }
}

async function checkResizedChoices(page: Page, table: Locator): Promise<void> {
  await table.locator('[data-row-key="socket-0"]').press('Enter')
  const choices = page.locator('.resources-socket-choice')
  await expect(choices.locator('.resources-effect-value').first()).toBeVisible()
  expect(await choices.evaluateAll(choiceLayoutIssues)).toEqual([])
}

test('choice lines follow resized and moved columns in the card body', async ({ page }) => {
  const { table } = await resizeChoiceColumn(page, 'Type')
  const value = table.getByRole('columnheader', { name: 'Value', exact: true })
  for (const position of [3, 2, 1]) {
    if (position !== 3) await value.press('Shift+ArrowLeft')
    await expect(table.getByRole('columnheader').nth(position - 1)).toHaveAccessibleName('Value')
    await checkResizedChoices(page, table)
    await page.keyboard.press('Escape')
    await expect(page.locator('.resources-socket-picker')).toHaveCount(0)
  }
})

for (const { column, width, layout } of [
  { column: 'Type', width: 510, layout: 'compact' },
  { column: 'Value', width: 375, layout: 'stacked' },
] as const) {
  test(`resized ${column} keeps choice lines inside the ${layout} list and returns to its width`, async ({
    page,
  }) => {
    const { table, cell, resizedWidth } = await resizeChoiceColumn(page, column)
    const wide = page.viewportSize()!
    await page.setViewportSize({ ...wide, width })
    await expect(table).toHaveAttribute('data-column-layout', layout)
    await checkResizedChoices(page, table)
    await page.setViewportSize(wide)
    await expect(table).toHaveAttribute('data-column-layout', 'full')
    await expect.poll(async () => (await cell.boundingBox())!.width).toBe(resizedWidth)
    expect(await page.locator('.resources-socket-choice').evaluateAll(choiceLayoutIssues)).toEqual(
      [],
    )
  })
}

interface ChoiceAppearance {
  faint: string
  muted: string
  link: string
  numeric: string
  accent: string
  selected: string
  isStacked: boolean
}

function choiceGroupIssues(
  groups: Element[],
  { faint, muted, link, numeric, accent, selected, isStacked }: ChoiceAppearance,
): string[] {
  const issues: string[] = []
  const sample = document.createElement('span')
  document.body.append(sample)
  sample.style.fontFamily = 'var(--font-mono)'
  const mono = getComputedStyle(sample).fontFamily
  const label = getComputedStyle(sample).getPropertyValue('--fs-label').trim()
  sample.remove()
  for (const group of groups) {
    const isList = group.matches('.resources-socket-choice')
    const name = group.querySelector(
      isList ? '.resources-choice-heading' : '.resources-effect-name__text',
    )!
    const nameStyle = getComputedStyle(name)
    const left = name.getBoundingClientRect().left
    const check = (isValid: boolean, problem: string): void => {
      if (!isValid)
        issues.push(
          `${group.getAttribute('data-row-key') ?? 'list'}: ${name.textContent} ${problem}`,
        )
    }
    check(nameStyle.fontWeight === '600', 'needs a semibold name')
    if (group.matches('[aria-pressed="true"]')) {
      check(nameStyle.color === accent, 'needs an accent name')
      check(getComputedStyle(group).backgroundColor === selected, 'needs a selected background')
    }
    const description = group.querySelector(
      '.resources-socket-description, .resources-socket-choice__details',
    )
    if (!isList) check(!!description, 'missing slot name')
    if (description) {
      const detail = getComputedStyle(description)
      check(
        detail.fontWeight === '400' &&
          detail.fontSize === label &&
          detail.color === (isList ? faint : muted),
        isList ? 'needs a regular faint level' : 'needs a regular muted slot name',
      )
    }
    const lines = isList
      ? [...group.querySelectorAll('.resources-effect-line')]
      : [
          ...group.parentElement!.querySelectorAll(
            ['effect', 'set']
              .map((part) => `[data-row-key^="${group.getAttribute('data-row-key')}/${part}-"]`)
              .join(),
          ),
        ]
    if (!isList) {
      const rows = [group, ...lines]
      for (const row of rows) {
        const style = getComputedStyle(row)
        const hasRule =
          parseFloat(style.borderBottomWidth) > 0 && style.borderBottomColor !== 'rgba(0, 0, 0, 0)'
        check(hasRule === (row === rows.at(-1)), 'needs a rule only after the group')
      }
    }
    for (const line of lines) {
      const text = line.querySelector('.resources-effect-name .resources-hover-anchor')!
      const style = getComputedStyle(text)
      check(style.fontSize === label && style.fontWeight === '400', 'needs a regular label')
      check(
        style.color === link && style.textDecorationLine === 'underline',
        'has the wrong link style',
      )
      const bounds = text.getBoundingClientRect()
      check(Math.abs(bounds.left - left - 14) <= 0.5, 'needs a 14px indent')
      const type = line.querySelector('.resources-effect-type')
      if (type && isStacked) {
        const box = type.getBoundingClientRect()
        check(
          Math.abs(box.left - bounds.left) <= 0.5 && box.top >= bounds.bottom - 1,
          'needs the type below the line name',
        )
      }
      const value = line.querySelector('.resources-effect-value')
      if (value) {
        const number = getComputedStyle(value)
        check(
          number.color === numeric &&
            number.fontFamily === mono &&
            number.fontSize === label &&
            number.fontWeight === '400',
          'needs a numeric label',
        )
      }
    }
  }
  return issues
}

for (const width of [1440, 375]) {
  test.describe(`choice groups at ${width}px`, () => {
    test.describe.configure({ mode: 'default' })
    let page: Page
    let specimen: Locator
    let appearance: ChoiceAppearance
    const headings = '.ledger-row:has(.resources-socket-name)'
    test.beforeAll(async ({ browser }) => {
      page = await browser.newPage({ viewport: { width, height: 900 } })
      await page.goto('/dev/components')
      specimen = page.locator('.component-gallery__specimen:has(h3:text-is("Every choice shape"))')
      await specimen.locator(headings).first().waitFor()
      await page.evaluate(() => document.fonts.ready)
      await page.evaluate(captureRestGeometry)
      appearance = {
        faint: await tokenColor(page, '--text-faint'),
        muted: await tokenColor(page, '--text-muted'),
        link: await tokenColor(page, '--text-link'),
        numeric: await tokenColor(page, '--text-numeric'),
        accent: await tokenColor(page, '--text-accent'),
        selected: await tokenColor(page, '--surface-selected'),
        isStacked: width === 375,
      }
    })
    test.afterAll(async () => page.close())

    test('every choice shape has a heading and subordinate lines on both cards', async () => {
      const slots = specimen.locator(`.detail-card--pane ${headings}`)
      const cards = specimen.locator('.detail-card')
      await expect(cards).toHaveCount(2)
      await expect(cards.locator(headings)).toHaveCount(2 * (await slots.count()))
      for (const card of await cards.all())
        expect(await card.evaluate(auditDetailOverflow)).toEqual([])
      expect(await cards.locator(headings).evaluateAll(choiceGroupIssues, appearance)).toEqual([])
    })

    for (const variant of ['pane', 'hover']) {
      test(`a matched choice marks the words on each line in the ${variant} card`, async () => {
        const card = page.locator(
          `.component-gallery__specimen:has(h3:text-is("Picked choice matching Bonuses and Set")) .detail-card--${variant}`,
        )
        await expect(card.locator('[data-row-key="socket-1/set-0"] mark').first()).toBeVisible()
        await expect(card.locator('[data-row-key^="socket-3/effect-"]:has(mark)')).toHaveCount(2)
      })
    }

    for (const kind of ['option', 'augment']) {
      test(`every choice shape has a heading and subordinate lines on the ${kind} list`, async () => {
        const selector = '[data-hover-card-kind="augment"]'
        const group = specimen.locator(
          `.detail-card--pane ${headings}${kind === 'augment' ? selector : `:not(${selector})`}`,
        )
        const slot = group.first()
        await slot.press('Enter')
        await expect(slot).toHaveAttribute('aria-expanded', 'true')
        const picker = page.locator('.resources-socket-picker')
        const choices = picker.locator('.resources-socket-choice')
        await expect(choices).toHaveCount(await group.count())
        await expect(picker.locator('[aria-pressed="true"]')).toHaveCount(1)
        expect(await picker.evaluate(auditDetailOverflow)).toEqual([])
        expect(await choices.evaluateAll(choiceLayoutIssues)).toEqual([])
        expect(await choices.evaluateAll(choiceGroupIssues, appearance)).toEqual([])
        await page.keyboard.press('Escape')
        await expect(picker).toHaveCount(0)
      })
    }

    test('opens Ethereal and its augment pieces from a picked set row without navigating', async () => {
      const row = specimen
        .locator('.detail-card--pane [data-row-key^="socket-5/set-"]')
        .filter({ hasText: ethereal.name })
      await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
      await expect(page).toHaveURL(/#augments$/)
      const address = page.url()
      await row.locator('.resources-hover-anchor').click()
      const setCard = page.locator('.hover-card[data-kind="set"]')
      await expect(setCard.locator('.detail-card__name')).toHaveText(ethereal.name)
      await page.keyboard.press('Alt')
      await expect(setCard).toHaveClass(/hover-card--pinned/)
      const augments = setCard.locator('[data-section-key="augments"]')
      await expect(augments.getByRole('heading', { name: 'Augments', exact: true })).toBeVisible()
      const names = augments.locator('.resources-hover-anchor')
      await expect(names).toHaveCount(5)
      await augments
        .getByRole('button', { name: `+${ethereal.augments.length - 5} more`, exact: true })
        .click()
      await expect(names).toHaveText(ethereal.augments.map((augment) => augment.name))
      expect(await setCard.evaluate(auditDetailOverflow)).toEqual([])
      await page.mouse.move(0, 0)
      await setCard.focus()
      const bonuses = setCard.locator(
        '[data-section-key="set-bonuses"] .resources-hover-effect-row',
      )
      await expect(bonuses).toHaveCount(ethereal.tiers.flatMap((tier) => tier.effects).length)
      for (const bonus of await bonuses.all()) {
        await page.keyboard.press('Tab')
        await expect(bonus).toBeFocused()
      }
      await page.keyboard.press('Tab')
      await expect(names.first()).toBeFocused()
      await expectWholeRowRing(names.first(), '.hover-card')
      const augment = page.locator('.hover-card[data-kind="augment"]')
      await expect(augment.locator('.detail-card__name')).toHaveText(ethereal.augments[0].name)
      await expect(setCard).toBeVisible()
      await expect(page).toHaveURL(address)
      await page.keyboard.press('Escape')
      await expect(augment).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(setCard).toHaveCount(0)
    })

    for (const { title, parts } of [
      { title: 'Every choice shape', parts: 7 },
      { title: 'Augment notes', parts: 1 },
    ])
      for (let part = 0; part < parts; part++) {
        test(`arrow keys reach every choice and effect with a clear focus ring in ${title}, part ${part + 1} of ${parts}`, async () => {
          const pane = page.locator(
            `.component-gallery__specimen:has(h3:text-is("${title}")) .detail-card--pane`,
          )
          const rows = pane.locator('.ledger-row[data-row-key^="socket-"]')
          await rows.first().scrollIntoViewIfNeeded()
          if (title === 'Augment notes')
            await expect(rows.locator('.resources-note-marker').first()).toBeVisible()
          const ids = await rows.evaluateAll((elements) => elements.map((row) => row.id))
          const start = Math.floor((ids.length * part) / parts)
          const end = Math.floor((ids.length * (part + 1)) / parts)
          expect(end).toBeGreaterThan(start)
          const entry = page.locator(`[id="${ids[Math.max(0, start - 1)]}"]`)
          await entry.focus()
          await expect(entry).toBeFocused()
          for (let index = start; index < end; index++) {
            if (index) await page.keyboard.press('ArrowDown')
            await expect(page.locator(':focus')).toHaveId(ids[index])
            const ring = await page.evaluate(auditFocusedRing, platformTextLayoutClearanceTolerance)
            expect(ring.issues, ring.stop).toEqual([])
          }
        })
      }
  })
}

for (const { width, typePlace } of [
  { width: 1440, typePlace: 'beside' },
  { width: 375, typePlace: 'under' },
])
  test(`several-line choices keep each bonus type whole ${typePlace} its name at ${width}px, like the rows`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Filled socket choices', exact: true }),
    })
    await specimen.locator('.detail-card--pane [data-row-key="socket-3"]').click()
    const effectLines = page.locator('.resources-socket-choice .resources-effect-line')
    await expect(effectLines.first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const typeGeometry = await effectLines.evaluateAll((lines) =>
      lines.map((line) => {
        const name = line.querySelector('[data-effect-line-part="name"]')!.getBoundingClientRect()
        const type = line.querySelector('[data-effect-line-part="type"]')!
        const range = document.createRange()
        range.selectNodeContents(type.querySelector('.resources-effect-type')!)
        const bounds = range.getBoundingClientRect()
        return {
          text: type.textContent,
          lineCount: new Set([...range.getClientRects()].map((rect) => rect.top)).size,
          place: bounds.top >= name.bottom - 1 && bounds.left === name.left ? 'under' : 'beside',
        }
      }),
    )
    expect(typeGeometry.length).toBeGreaterThan(1)
    for (const type of typeGeometry)
      expect(type).toEqual({ text: type.text, lineCount: 1, place: typePlace })
  })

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
    const picker = page.getByRole('group', { name: 'Blue Augment Slot choices', exact: true })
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

test('Green Steel bracers show five folded sets from three picks in slot order', async ({
  page,
}) => {
  await page.goto(`/resources/items/${bracers.slug}`)
  const detail = page.getByRole('region', { name: 'Item details', exact: true })
  const picker = page.locator('.resources-socket-picker')
  const choices = [
    tierOne.augments.find(
      (augment) => augment.slug === '22-charisma-skills-6-umd-151-spell-points',
    )!,
    tierTwo.augments.find((augment) => augment.slug === 'acid-damage-on-being-hit-10d6')!,
    tierThree.augments.find((augment) => augment.slug === '2-will-save-quality')!,
  ]
  for (const choice of [...choices].reverse()) {
    const slot = bracers.crafting_slots.find((slot) =>
      choice.slots.some(({ slug }) => slug === slot.slot_type.slug),
    )!
    const key = `socket-${slot.sort_order}`
    const row = detail.locator(`[data-row-key="${key}"]`)
    await row.press('Enter')
    await expect(row).toHaveAttribute('aria-expanded', 'true')
    const choiceName = picker.getByText(choice.name, { exact: true })
    await choiceName.hover()
    await expect(page.locator('.hover-card[data-kind="augment"]')).toContainText(choice.name)
    await choiceName.click()
    await expect(picker).toHaveCount(0)
    await expect(row).toContainText(choice.name)
    await expect(detail.locator(`[data-row-key^="${key}/set-"] .resources-effect-name`)).toHaveText(
      choice.sets.map((set) => set.name),
    )
  }
  const sets = new Map(
    choices.flatMap((choice) => choice.sets.map((set) => [set.slug, set.name] as const)),
  )
  expect(sets.size).toBe(5)
  const bands = detail.locator('.ledger-row--heading')
  await expect(bands.locator('.resources-set-name')).toHaveText([...sets.values()])
  await expect(bands.and(page.locator('[aria-expanded="false"]'))).toHaveCount(5)
  await bands.first().click()
  await expect(bands.first()).toHaveAttribute('aria-expanded', 'true')
  await expect(
    detail
      .locator('.resources-set-tier-heading')
      .filter({ hasText: /pieces/ })
      .first(),
  ).toBeVisible()
})

test('a pick whose choices another item shares costs only this item’s recipe', async ({ page }) => {
  const slot = capturedWrath.crafting_slots[0]
  const choice = slot.options.at(-1)!
  const sharedChoice = everyItemOptions.options.find((option) => option.name === choice.name)!
  expect(sharedChoice.crafting.length).toBeGreaterThan(1)
  const detail = await openItemWithPick(page, {
    item: capturedWrath,
    slotSortOrder: slot.sort_order,
    choiceName: choice.name,
    choiceListFor: ({ pathname, searchParams }) => {
      if (pathname !== `/v1/crafting-systems/${slot.crafting_system.slug}/options`) return undefined
      return searchParams.get('item') === capturedWrath.slug ? wrathOptions : everyItemOptions
    },
  })
  await expect(detail.locator('.resources-craft-cost .cost-line')).toHaveText(
    choice.crafting[0].cost.map((line) => `${line.quantity} × ${line.name}`),
  )
  await expect(detail.locator('.resources-recipe-button')).toHaveCount(0)
})
