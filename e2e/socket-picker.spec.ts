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
      await expect(picker.locator('.resources-socket-choice').first()).toBeVisible()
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
      for (const shouldForceScrollbar of [false, true]) {
        if (shouldForceScrollbar)
          await picker.locator('.resources-socket-options').evaluate((element) => {
            const options = element as HTMLElement
            options.style.overflowY = 'scroll'
            options.style.scrollbarGutter = 'stable'
            options.style.maxHeight = '40px'
            for (const name of options.querySelectorAll<HTMLElement>(
              '.resources-socket-choice__name > span:first-child',
            ))
              name.style.width = '60px'
          })
        for (const choice of await picker.locator('.resources-socket-choice').all()) {
          const name = choice.locator('.resources-socket-choice__name > span').first()
          expect((await name.boundingBox())!.x - bounds.x).toBeCloseTo(48, 1)
          if (shouldForceScrollbar)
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
}

interface ChoiceAppearance {
  muted: string
  link: string
  numeric: string
  accent: string
  selected: string
  isStacked: boolean
}

function choiceGroupIssues(
  groups: Element[],
  { muted, link, numeric, accent, selected, isStacked }: ChoiceAppearance,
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
      isList ? '.resources-socket-choice__name > span:first-child' : '.resources-effect-name__text',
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
    )!
    const detail = getComputedStyle(description)
    check(detail.fontWeight === '400' && detail.color === muted, 'needs regular muted details')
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
      const text = line.querySelector(
        isList ? '.resources-effect-name' : '.resources-effect-name .resources-hover-anchor',
      )!
      const style = getComputedStyle(text)
      check(style.fontSize === label && style.fontWeight === '400', 'needs a regular label')
      check(
        style.color === (isList ? muted : link) &&
          style.textDecorationLine === (isList ? 'none' : 'underline'),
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
      test(`a matched choice has uninterrupted tint and accent in the ${variant} card`, async () => {
        const card = page.locator(
          `.component-gallery__specimen:has(h3:text-is("Picked choice matching Bonuses and Set")) .detail-card--${variant}`,
        )
        await expect(card.locator('[data-row-key="socket-1/set-0"]')).toHaveClass(
          /ledger-row--highlighted/,
        )
        const rows = card.locator('[data-row-key="socket-3"], [data-row-key^="socket-3/effect-"]')
        await expect(rows).toHaveCount(3)
        await expect(rows.and(page.locator('.ledger-row--highlighted'))).toHaveCount(3)
        const middle = rows.nth(1)
        await middle.evaluate((row) => row.scrollIntoView({ block: 'center' }))
        const stripe = async (): Promise<number[][]> => {
          const [first, last] = await rows.evaluateAll((elements) =>
            [elements[0], elements.at(-1)!].map((row) => {
              const { left, top, height } = row.getBoundingClientRect()
              return { x: Math.round(left), y: Math.round(top + height / 2) }
            }),
          )
          const image = await page.screenshot({
            clip: { ...first, width: 10, height: last.y - first.y },
          })
          return page.evaluate(async (data) => {
            const picture = new Image()
            picture.src = `data:image/png;base64,${data}`
            await picture.decode()
            const canvas = document.createElement('canvas')
            canvas.width = picture.width
            canvas.height = picture.height
            const context = canvas.getContext('2d')!
            context.drawImage(picture, 0, 0)
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
            const colors = new Uint32Array(pixels.buffer)
            return [0, 8].map((x) => [
              ...new Set(colors.filter((_, index) => index % canvas.width === x)),
            ])
          }, image.toString('base64'))
        }
        const [accent, tint] = await stripe()
        expect.soft(accent, 'accent stripe').toHaveLength(1)
        expect.soft(tint, 'row tint').toHaveLength(1)
        expect(accent).not.toEqual(tint)
        await middle.hover({ position: { x: 10, y: 10 } })
        expect(await stripe()).toEqual([accent, tint])
        await page.mouse.move(0, 0)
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
    const slot = bracers.crafting_slots.find((slot) => choice.slots.includes(slot.label))!
    const key = `socket-${slot.sort_order}`
    const row = detail.locator(`[data-row-key="${key}"]`)
    await row.press('Enter')
    await expect(row).toHaveAttribute('aria-expanded', 'true')
    await picker.getByText(choice.name, { exact: true }).click()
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
