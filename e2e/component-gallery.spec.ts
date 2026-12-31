import {
  GALLERY_FOCUS_SCOPES,
  clearGalleryFocusMarks,
  startGalleryFocusWalk,
  galleryFocusStop,
  galleryFocusGroups,
  shareGalleryWalkPage,
} from './galleryFocusWalk'
import { writeFile } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'
import {
  auditFocusedRing,
  captureRestGeometry,
  platformTextLayoutClearanceTolerance,
} from './focusRingAudit'
import { expectWholeRowRing } from './scrolledRowRing'
import { COMPONENT_GALLERY_SECTIONS } from '../src/features/resources/dev/componentGallerySections'

for (const section of COMPONENT_GALLERY_SECTIONS) {
  test(`gallery walk partitions cover every rendered Tab stop exactly once in ${section.id}`, async ({
    page,
  }) => {
    await page.goto('/dev/components')
    await expect(page.locator('.component-gallery__specimen').last()).toBeVisible()
    await expect(page.locator('.component-gallery .page-section header[id]')).toHaveCount(
      COMPONENT_GALLERY_SECTIONS.length,
    )
    const expected = await page
      .locator(`.component-gallery header[id="${section.id}"]`)
      .evaluate((header) => {
        const stops = [
          ...header
            .closest('.page-section')!
            .querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]'),
        ].filter(
          (element) =>
            element.tabIndex >= 0 &&
            !element.matches(':disabled') &&
            element.getClientRects().length > 0 &&
            getComputedStyle(element).visibility !== 'hidden',
        )
        return stops.map((element, index) => {
          element.dataset.galleryStopIndex = String(index)
          return index
        })
      })
    const visited: number[] = []
    for (const scope of GALLERY_FOCUS_SCOPES.filter((scope) => scope.section === section.id)) {
      await clearGalleryFocusMarks(page)
      await startGalleryFocusWalk(page, scope)
      visited.push(
        ...(await page
          .locator('[data-gallery-focus-walk][data-gallery-stop-index]')
          .evaluateAll((elements) =>
            elements.map((element) => Number((element as HTMLElement).dataset.galleryStopIndex)),
          )),
      )
    }
    expect(expected.length).toBeGreaterThan(0)
    expect(visited.sort((left, right) => left - right)).toEqual(expected)
  })
}

const ONE_LINE_SOCKET_NAME = 'red'
const WRAPPED_SOCKET_NAME = 'upgrade: tier 2 (vaults of the artificers)'
const UNBROKEN_MATERIAL_NAME = 'Adamantine'.repeat(4)
const WRAPPED_RAID_NAME_START = 'An exceptionally long gallery raid'
const UNUSED_MATERIAL_NAME = 'Crystal'

for (const width of [1440, 375]) {
  test(`filter option names and counts remain whole at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    await page.evaluate(() => document.fonts.ready)
    const specimen = page
      .locator('article')
      .filter({ has: page.getByRole('heading', { name: 'Every chip', exact: true }) })
    const pickers = await page.evaluate(async () => {
      const declarationsPath = '/src/features/resources/queries/itemList.ts'
      const galleryClientPath = '/src/features/resources/dev/GalleryQueryClient.ts'
      const { ITEM_LIST_FILTERS, EMPTY_ITEM_FILTERS } = (await import(
        declarationsPath
      )) as typeof import('../src/features/resources/queries/itemList')
      const { GalleryQueryClient } = (await import(
        galleryClientPath
      )) as typeof import('../src/features/resources/dev/GalleryQueryClient')
      const client = new GalleryQueryClient()
      const declaredPickers = Object.entries(ITEM_LIST_FILTERS).map(([key, declaration]) => {
        const vocabulary = client.getQueryData(declaration.optionSource.queryOptions('').queryKey!)
        const { options } = declaration.optionSource.toOptionSet({
          shown: vocabulary,
          unsearched: vocabulary,
          values: EMPTY_ITEM_FILTERS,
        })
        const hasCard = (option: { detailSlug?: string }): boolean =>
          Boolean('hoverKind' in declaration && declaration.hoverKind && option.detailSlug)
        const expandedValue = key === 'bonuses' ? 'Strength' : null
        return {
          name: declaration.label,
          expandedValue,
          options: options.flatMap((option) => [
            { name: option.label, itemCount: option.itemCount, hasCard: hasCard(option) },
            ...(option.value === expandedValue ? (option.children ?? []) : []).map((child) => ({
              name: child.nestedLabel ?? child.label,
              hasCard: hasCard(child),
              itemCount: child.itemCount,
            })),
          ]),
        }
      })
      client.clear()
      return declaredPickers
    })
    expect(pickers.flatMap(({ options }) => options.map(({ name }) => name))).toEqual(
      expect.arrayContaining([
        ONE_LINE_SOCKET_NAME,
        WRAPPED_SOCKET_NAME,
        UNBROKEN_MATERIAL_NAME,
        expect.stringContaining(WRAPPED_RAID_NAME_START),
        UNUSED_MATERIAL_NAME,
      ]),
    )
    for (const picker of pickers) {
      await specimen.getByRole('button', { name: picker.name, exact: true }).click()
      const listbox = page.getByRole('listbox')
      await expect(listbox).toBeVisible()
      if (picker.expandedValue) {
        await listbox
          .getByRole('option', { name: /Strength.*Stat/ })
          .getByText('Stat, Any type')
          .click()
        await expect(listbox.getByRole('option', { name: /Strength \(Insightful\)/ })).toBeVisible()
      }
      const options = listbox.getByRole('option')
      expect(picker.options.length, width + 'px ' + picker.name).toBeGreaterThan(0)
      await expect(options, width + 'px ' + picker.name).toHaveCount(picker.options.length)
      const geometries = await options.evaluateAll(
        (rows, expectedOptions) =>
          rows.map((row, optionIndex) => {
            const label = row.querySelector<HTMLElement>('.combobox-option-label')!
            const name = label.querySelector('[data-card-name]') ?? label
            const hasUnderline = getComputedStyle(name).textDecorationLine === 'underline'
            const labelRects: DOMRect[] = []
            const failures: string[] = []
            const rowRect = row.getBoundingClientRect()
            function textRects(root: Node): { node: Node; rect: DOMRect }[] {
              const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
              const rectangles: { node: Node; rect: DOMRect }[] = []
              while (walker.nextNode()) {
                const range = document.createRange()
                range.selectNodeContents(walker.currentNode)
                rectangles.push(
                  ...[...range.getClientRects()].map((rect) => ({
                    node: walker.currentNode,
                    rect,
                  })),
                )
              }
              return rectangles
            }
            function checkClipping(node: Node, rect: DOMRect, part: string): void {
              for (let ancestor = node.parentElement; ancestor; ancestor = ancestor.parentElement) {
                const bounds = ancestor.getBoundingClientRect()
                const style = getComputedStyle(ancestor)
                const doesClipX =
                  ancestor === row || /hidden|clip|auto|scroll/.test(style.overflowX)
                const doesClipY =
                  ancestor === row || /hidden|clip|auto|scroll/.test(style.overflowY)
                if (
                  (doesClipX &&
                    (rect.left < bounds.left - 0.5 || rect.right > bounds.right + 0.5)) ||
                  (doesClipY && (rect.top < bounds.top - 0.5 || rect.bottom > bounds.bottom + 0.5))
                )
                  failures.push(part + ' clipped by ' + ancestor.className)
                if (ancestor === row) break
              }
            }
            for (const { node, rect } of textRects(label)) {
              labelRects.push(rect)
              checkClipping(node, rect, 'name')
            }
            let count: string | null = null
            if (expectedOptions[optionIndex].itemCount !== undefined) {
              const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
              let finalText: Node | null = null
              while (walker.nextNode()) {
                if (!label.contains(walker.currentNode) && walker.currentNode.textContent?.trim())
                  finalText = walker.currentNode
              }
              const digits = finalText?.textContent?.match(/\d+\s*$/)
              if (!finalText || !digits) failures.push('missing count')
              else {
                count = digits[0].trim()
                const range = document.createRange()
                range.setStart(finalText, digits.index!)
                range.setEnd(finalText, digits.index! + count.length)
                const countRects = [...range.getClientRects()]
                if (!countRects.length) failures.push('missing count geometry')
                for (const rect of countRects) {
                  checkClipping(finalText, rect, 'count')
                  if (labelRects.some((labelRect) => labelRect.right > rect.left + 0.5))
                    failures.push('name overlaps count')
                }
              }
            }
            return {
              name: label.textContent,
              hasUnderline,
              count,
              height: rowRect.height,
              failures,
            }
          }),
        picker.options,
      )
      for (const [optionIndex, geometry] of geometries.entries()) {
        const expectedOption = picker.options[optionIndex]
        const context = width + 'px ' + picker.name + ': ' + expectedOption.name
        expect.soft(geometry.hasUnderline, context).toBe(expectedOption.hasCard)
        expect.soft(geometry.name, context).toBe(expectedOption.name)
        expect.soft(geometry.failures, context).toEqual([])
        if (expectedOption.itemCount !== undefined)
          expect.soft(geometry.count, context).toBe(String(expectedOption.itemCount))
        if (geometry.name === ONE_LINE_SOCKET_NAME) expect.soft(geometry.height, context).toBe(28)
        if (geometry.name === WRAPPED_SOCKET_NAME) {
          expect.soft(geometry.count, context).toBe('112')
          expect.soft(geometry.height, context).toBeGreaterThan(28)
        }
        if (geometry.name === UNBROKEN_MATERIAL_NAME) {
          expect.soft(geometry.count, context).toBe('12345')
          expect.soft(geometry.height, context).toBeGreaterThan(28)
        }
        if (geometry.name?.startsWith(WRAPPED_RAID_NAME_START))
          expect.soft(geometry.height, context).toBeGreaterThan(28)
        if (geometry.name === UNUSED_MATERIAL_NAME) expect.soft(geometry.count, context).toBe('0')
      }
      await page.getByRole('combobox').press('Escape')
      await expect(listbox).toBeHidden()
    }
  })
}

test('hover reopens a clicked name after Escape without moving focus', async ({ page }) => {
  await page.goto('/dev/components')
  const name = page
    .locator('.detail-card--pane .resources-hover-anchor[data-toggles-card][aria-expanded]')
    .first()
  const card = page.getByRole('dialog')
  await name.click()
  await expect(name).toBeFocused()
  await expect(card).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  await page.mouse.move(0, 0)
  await expect(name).toBeFocused()
  await name.hover()
  await expect(name).toHaveAttribute('aria-expanded', 'true')
  await expect(card).toBeVisible()
  await expect(name).toBeFocused()
})

test('card link underlines take no layout space', async ({ page }) => {
  await page.goto('/dev/components')
  await page.evaluate(() => document.fonts.ready)
  const anchor = page.locator('.component-gallery__figure .resources-hover-anchor').first()
  await expect(anchor).toHaveCSS('text-decoration-line', 'underline')
  const before = await anchor.boundingBox()
  await anchor.evaluate((element) => {
    element.style.textDecorationLine = 'none'
  })
  expect(await anchor.boundingBox()).toEqual(before)
  await anchor.evaluate((element) => {
    element.style.removeProperty('text-decoration-line')
  })
  expect(await anchor.boundingBox()).toEqual(before)
})

interface ElementGeometry {
  top: number
  left: number
  width: number
  height: number
}

function craftingGeometry(specimen: Locator): Promise<ElementGeometry[]> {
  return specimen
    .locator(
      '.resources-craft-total, .resources-craft-total > .fold__line .fold__control, .resources-craft-pick > *, .resources-craft-pick-title, .resources-recipe-button, .resources-recipe-count, .resources-craft-cost-note, .resources-detail-actions',
    )
    .evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect()
        const origin = element.closest('.detail-card')!.getBoundingClientRect()
        return {
          top: rect.top - origin.top,
          left: rect.left - origin.left,
          width: rect.width,
          height: rect.height,
        }
      }),
    )
}

function costTextSpacing(total: Element): {
  betweenIngredients: number
  beforeMore: number
  afterMore: number | null
} {
  function textTops(element: Element): number[] {
    const range = document.createRange()
    range.selectNodeContents(element)
    return [...range.getClientRects()].map((rect) => rect.top)
  }
  const names = [...total.querySelectorAll('.cost-line__name')].map(textTops)
  const moreTop = textTops(total.querySelector('.fold__control > span')!)[0]
  const unwrappedPair = names.findIndex(
    (tops, index) => new Set(tops).size === 1 && index + 1 < names.length,
  )
  const lastTopBeforeMore = Math.max(...names.flat().filter((top) => top < moreTop))
  const firstTopAfterMore = Math.min(...names.flat().filter((top) => top > moreTop))
  return {
    betweenIngredients: names[unwrappedPair + 1][0] - names[unwrappedPair][0],
    beforeMore: moreTop - lastTopBeforeMore,
    afterMore: Number.isFinite(firstTopAfterMore) ? firstTopAfterMore - moreTop : null,
  }
}

async function openSeveralRecipes(page: Page, width: number): Promise<Locator> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/dev/components')
  const specimen = page.locator('.component-gallery__specimen').filter({
    has: page.getByRole('heading', { name: 'Several recipes on every pick', exact: true }),
  })
  await expect(specimen.locator('.resources-craft-total > .fold__line .fold__control')).toHaveCount(
    2,
  )
  await page.evaluate(() => document.fonts.ready)
  return specimen
}

function toggleBothTotals(specimen: Locator): Promise<void> {
  return specimen
    .locator('.resources-craft-total > .fold__line .fold__control')
    .evaluateAll((toggles) => {
      for (const toggle of toggles) (toggle as HTMLElement).click()
    })
}

async function chooseRecipe(pick: Locator, position: number): Promise<void> {
  const button = pick.locator('.resources-recipe-button')
  await button.press('Enter')
  const list = pick.getByRole('group', { name: / recipes$/ })
  await list.getByRole('button').nth(position).press('Enter')
  await expect(list).toHaveCount(0)
  await expect(button).toHaveAccessibleName(new RegExp(`^Recipe ${position + 1} of `))
}

async function visitEveryRecipeChoice(
  specimen: Locator,
  checkChoice: () => Promise<void>,
): Promise<void> {
  const picks = specimen.locator('.detail-card--pane .resources-craft-pick')
  const changedPicks = [2, 1, 2, 0, 2, 1, 2]
  const choice = [0, 0, 0]
  await expect(picks).toHaveCount(choice.length)
  await checkChoice()
  for (const pick of changedPicks) {
    choice[pick] = 1 - choice[pick]
    await chooseRecipe(picks.nth(pick), choice[pick])
    await checkChoice()
  }
}

test('clicking an enchantment row after scrolling away from a recipe list opens it without moving the page', async ({
  page,
}) => {
  const specimen = await openSeveralRecipes(page, 1440)
  await toggleBothTotals(specimen)
  const card = specimen.locator('.detail-card--pane')
  const opener = card.locator('.resources-recipe-button').last()
  const target = card.locator('[data-row-key="socket-1"]')
  await opener.scrollIntoViewIfNeeded()
  await opener.click()
  await expect(opener).toHaveAttribute('aria-expanded', 'true')
  await target.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await opener.evaluate((element) => {
    const scroller = element.closest('.app-content')!
    const hiddenBelow = element.getBoundingClientRect().bottom - window.innerHeight
    if (hiddenBelow <= 0) scroller.scrollTop += Math.min(0, hiddenBelow - 100)
  })
  const scrollTop = (): Promise<number> =>
    page.locator('.app-content').evaluate((element) => element.scrollTop)
  const before = await scrollTop()
  const { x, y, width, height } = (await target.boundingBox())!
  await page.mouse.click(x + width / 2, y + height / 2)
  await expect(opener).toHaveAttribute('aria-expanded', 'false')
  await expect(target).toHaveAttribute('aria-expanded', 'true')
  expect(await scrollTop()).toBe(before)
})

test('fold arrows take the colour of the word beside them', async ({ page }) => {
  await page.goto('/dev/components')
  for (const place of ['.resources-set-toggle', '.fold__action']) {
    const words = page.locator(place)
    await expect(words.first()).toBeAttached()
    const mismatches = await words.evaluateAll((elements) =>
      elements
        .map((word) => ({
          text: word.textContent,
          word: getComputedStyle(word).color,
          arrow: getComputedStyle(word.querySelector('.fold-arrow')!).color,
        }))
        .filter(({ word, arrow }) => word !== arrow),
    )
    expect(mismatches, place).toEqual([])
  }
})

for (const width of [1440, 375]) {
  test(`recipe selections keep both card layouts still at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    await page.evaluate(() => document.fonts.ready)
    const specimen = page
      .locator('.component-gallery__specimen')
      .filter({ has: page.getByRole('heading', { name: 'Filled socket choices', exact: true }) })
    const pane = specimen.locator('.detail-card--pane')
    const hover = specimen.locator('.detail-card--hover')
    const more = specimen.locator('.resources-craft-total > .fold__line .fold__control')
    const geometry = (): Promise<ElementGeometry[]> => craftingGeometry(specimen)
    await expect(more).toHaveCount(2)
    await expect(pane.locator('.resources-craft-total-lines .cost-line')).toHaveCount(5)
    const totals = await specimen.locator('.resources-craft-total').all()
    for (const total of totals) {
      const spacing = await total.evaluate(costTextSpacing)
      expect(spacing.beforeMore).toBeCloseTo(spacing.betweenIngredients, 0)
      expect(spacing.afterMore).toBeNull()
    }
    const closed = await geometry()
    for (const toggle of await more.all()) await toggle.click()
    await expect(pane.locator('.resources-craft-pick')).toHaveCount(3)
    if (width === 375) {
      const longName = pane
        .locator('.resources-craft-recipe-cost[data-active="true"] .cost-line__name')
        .filter({ hasText: 'Concentrated Gallery Dust' })
      expect(
        await longName.evaluate((element) => {
          const range = document.createRange()
          range.selectNodeContents(element)
          return range.getClientRects().length
        }),
      ).toBeGreaterThan(1)
    }
    const opened = await geometry()
    const pick = pane.locator('.resources-craft-pick').filter({
      has: page.locator('.resources-recipe-button'),
    })
    await expect(pick).toHaveCount(1)
    await expect(hover.locator('.resources-recipe-button')).toHaveCount(0)
    for (const total of totals) {
      const spacing = await total.evaluate(costTextSpacing)
      expect(spacing.beforeMore).toBeCloseTo(spacing.betweenIngredients, 0)
      expect(spacing.afterMore).toBeCloseTo(spacing.betweenIngredients, 0)
    }
    for (const position of [1, 0]) {
      await chooseRecipe(pick, position)
      await expect(hover.locator('.resources-recipe-count')).toHaveText(
        `Recipe ${position + 1} of 2`,
      )
      expect(await geometry()).toEqual(opened)
      for (const toggle of await more.all()) await toggle.click()
      expect(await geometry()).toEqual(closed)
      for (const toggle of await more.all()) await toggle.click()
    }
  })

  test(`the Total keeps exactly the room its tallest recipe choice needs at ${width}px`, async ({
    page,
  }) => {
    const specimen = await openSeveralRecipes(page, width)
    await toggleBothTotals(specimen)
    const blockSamples: { kept: number; needed: number }[][] = []
    await visitEveryRecipeChoice(specimen, async () => {
      const blocks = await specimen
        .locator('.resources-craft-total-lines .cost-line-list')
        .evaluateAll((lists) =>
          lists.map((list) => ({
            kept: list.parentElement!.getBoundingClientRect().height,
            needed: list.getBoundingClientRect().height,
          })),
        )
      expect(blocks).toHaveLength(4)
      blockSamples.push(blocks)
    })
    expect(blockSamples).toHaveLength(8)
    for (const block of blockSamples[0].keys()) {
      const tallest = Math.max(...blockSamples.map((blocks) => blocks[block].needed))
      for (const blocks of blockSamples)
        expect(Math.abs(blocks[block].kept - tallest)).toBeLessThanOrEqual(0.5)
    }
  })

  test(`measuring recipe choices adds nothing to what the pane and hover card scroll at ${width}px`, async ({
    page,
  }) => {
    const specimen = await openSeveralRecipes(page, width)
    for (const state of ['folded', 'open']) {
      if (state === 'open') await toggleBothTotals(specimen)
      const scrollHeights = await specimen
        .locator('.resources-detail-pane, .hover-card')
        .evaluateAll((cards) =>
          cards.map((card) => {
            const scroller = card.querySelector('.resources-detail-pane-body') ?? card
            const measuredLines = card.querySelector<HTMLElement>('.resources-craft-total-reserve')!
            const withMeasuredLines = scroller.scrollHeight
            measuredLines.style.display = 'none'
            const withoutMeasuredLines = scroller.scrollHeight
            measuredLines.style.removeProperty('display')
            return { withMeasuredLines, withoutMeasuredLines }
          }),
        )
      expect(scrollHeights).toHaveLength(2)
      for (const { withMeasuredLines, withoutMeasuredLines } of scrollHeights)
        expect(withMeasuredLines, state).toBe(withoutMeasuredLines)
    }
  })

  test(`no recipe choice on any pick moves the cost, the picks or the footer at ${width}px`, async ({
    page,
  }) => {
    const specimen = await openSeveralRecipes(page, width)
    const closed = await craftingGeometry(specimen)
    await toggleBothTotals(specimen)
    const opened = await craftingGeometry(specimen)
    await visitEveryRecipeChoice(specimen, async () => {
      expect(await craftingGeometry(specimen)).toEqual(opened)
      await toggleBothTotals(specimen)
      expect(await craftingGeometry(specimen)).toEqual(closed)
      await toggleBothTotals(specimen)
    })
    expect(await craftingGeometry(specimen)).toEqual(opened)
  })

  test(`Cost to craft rules off and titles each pick as drawn at ${width}px`, async ({ page }) => {
    const specimen = await openSeveralRecipes(page, width)
    await toggleBothTotals(specimen)
    for (const section of await specimen
      .locator('[data-section-key="cost-to-craft"] .resources-craft-cost')
      .all()) {
      const drawn = await section.evaluate((cost) => {
        const hairline = document.createElement('div')
        hairline.style.border = '1px solid var(--border-hairline)'
        cost.append(hairline)
        const { borderTopColor: hairlineColor } = getComputedStyle(hairline)
        hairline.remove()
        function hasRule(element: Element, side: 'Top' | 'Bottom'): boolean {
          const style = getComputedStyle(element)
          return (
            style[`border${side}Width`] === '1px' &&
            style[`border${side}Style`] === 'solid' &&
            style[`border${side}Color`] === hairlineColor
          )
        }
        const total = cost.querySelector('.resources-craft-total')!
        const picks = [...cost.querySelectorAll('.resources-craft-pick')]
        const more = cost.querySelector('.resources-craft-total > .fold__line .fold__control')!
        const totalLines = cost.querySelectorAll('.resources-craft-total-lines')
        return {
          isLineRuledOff: hasRule(more, 'Bottom'),
          pickRules: picks.map((pick) => hasRule(pick, 'Top')),
          unruled: [total, ...totalLines].some(
            (element) => hasRule(element, 'Top') || hasRule(element, 'Bottom'),
          ),
          titleSizes: [...cost.querySelectorAll('.resources-craft-pick-title')].map((title) =>
            parseFloat(getComputedStyle(title).fontSize),
          ),
          ingredientSize: parseFloat(
            getComputedStyle(cost.querySelector('.cost-line__name')!).fontSize,
          ),
          labels: picks.map((pick) => pick.querySelector('.section-label')?.textContent),
        }
      })
      expect(drawn).toMatchObject({
        isLineRuledOff: true,
        pickRules: [true, true, true],
        unruled: false,
        labels: ['Crafting: Tier 1', 'Crafting: Tier 2', 'Crafting: Tier 3'],
      })
      expect(new Set(drawn.titleSizes).size).toBe(1)
      expect(drawn.titleSizes[0]).toBeGreaterThanOrEqual(drawn.ingredientSize + 1)
    }
  })

  for (const placement of ['below', 'above'])
    test(`a recipe list ends with its button and starts inside the card ${placement} at ${width}px`, async ({
      page,
    }) => {
      const specimen = await openSeveralRecipes(page, width)
      await toggleBothTotals(specimen)
      const pick = specimen.locator('.detail-card--pane .resources-craft-pick').first()
      const button = pick.locator('.resources-recipe-button')
      await button.evaluate((element, placement) => {
        const scroller = element.closest('.app-content')!
        scroller.scrollTop +=
          element.getBoundingClientRect().top - (placement === 'below' ? 150 : 780)
      }, placement)
      const restingBox = (await button.boundingBox())!
      await button.click()
      const list = pick.getByRole('group', { name: / recipes$/ })
      await expect(list).toBeVisible()
      const listBox = (await list.boundingBox())!
      const lineBox = (await pick.locator('.resources-craft-pick-line').boundingBox())!
      expect(await button.boundingBox()).toEqual(restingBox)
      expect(lineBox.x + lineBox.width).toBeCloseTo(restingBox.x + restingBox.width, 1)
      expect(listBox.x + listBox.width).toBeCloseTo(restingBox.x + restingBox.width, 1)
      expect(listBox.width).toBeCloseTo(Math.min(360, lineBox.width), 1)
      expect(
        placement === 'below'
          ? listBox.y - restingBox.y - restingBox.height
          : restingBox.y - listBox.y - listBox.height,
      ).toBeCloseTo(4, 1)
    })

  test(`a pick’s name opens the card its enchantment row opens at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    const pane = page
      .locator('.component-gallery__specimen')
      .filter({ has: page.getByRole('heading', { name: 'Filled socket choices', exact: true }) })
      .locator('.detail-card--pane')
    await pane.locator('.resources-craft-total > .fold__line .fold__control').click()
    const name = pane.locator('.resources-craft-pick-title .resources-hover-anchor').first()
    await expect(name).toHaveText('Blue Warding Gem')
    const card = page.locator('.hover-card[data-kind="augment"]:not(.hover-card--preview)')
    const cardText = async (open: () => Promise<void>): Promise<string> => {
      await open()
      await expect(card).toBeVisible()
      const text = await card.innerText()
      await page.mouse.move(0, 0)
      await page.keyboard.press('Escape')
      await expect(card).toHaveCount(0)
      return text
    }
    const fromRow = await cardText(() =>
      pane.locator('[data-row-key="socket-6"]').hover({ position: { x: 60, y: 10 } }),
    )
    expect(fromRow).toContain('Blue Warding Gem')
    expect(await cardText(() => name.hover())).toBe(fromRow)
    await pane.locator('.resources-craft-total > .fold__line .fold__control').focus()
    expect(await cardText(() => page.keyboard.press('Tab'))).toBe(fromRow)
  })

  test(`crafting controls keep clear focus rings at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    const card = page
      .locator('.component-gallery__specimen')
      .filter({ has: page.getByRole('heading', { name: 'Filled socket choices', exact: true }) })
      .locator('.detail-card--pane')
    const heading = card.getByRole('button', { name: /Cost to craft/ })
    const more = card.locator('.resources-craft-total > .fold__line .fold__control')
    for (const control of [heading, more]) {
      await control.scrollIntoViewIfNeeded()
      await page.evaluate(captureRestGeometry)
      await control.focus()
      await page.keyboard.press('Shift')
      expect(
        (await page.evaluate(auditFocusedRing, platformTextLayoutClearanceTolerance)).issues,
      ).toEqual([])
    }
    await more.press('Enter')
    const button = card.locator('.resources-recipe-button')
    const names = await card.locator('.resources-craft-pick-title .resources-hover-anchor').all()
    expect(names.length).toBeGreaterThan(0)
    for (const control of [button, ...names]) {
      await control.scrollIntoViewIfNeeded()
      await page.evaluate(captureRestGeometry)
      await control.focus()
      await page.keyboard.press('Shift')
      expect(
        (await page.evaluate(auditFocusedRing, platformTextLayoutClearanceTolerance)).issues,
      ).toEqual([])
    }
    await button.press('Enter')
    const recipes = card.getByRole('group', { name: / recipes$/ }).getByRole('button')
    for (const recipe of await recipes.all()) {
      await recipe.focus()
      await page.keyboard.press('Shift')
      await expectWholeRowRing(recipe, '.resources-recipe-options')
    }
    await page.keyboard.press('Escape')
    await expect(button).toBeFocused()
    await heading.click()
    await page.evaluate(captureRestGeometry)
    await heading.focus()
    await page.keyboard.press('Shift')
    expect(
      (await page.evaluate(auditFocusedRing, platformTextLayoutClearanceTolerance)).issues,
    ).toEqual([])
  })

  test(`opening source costs keeps everything above the fold in place at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Folded three-line price', exact: true }),
    })
    for (const variant of ['pane', 'hover']) {
      const card = specimen.locator(`.detail-card--${variant}`)
      const toggle = card.locator('.resources-item-source-row > .fold__line .fold__control')
      await expect(toggle).toHaveText('3 ingredients Show')
      const arrowMatchesWord = (): Promise<boolean> =>
        toggle.evaluate((line) => {
          const word = line.querySelector('.fold__action')!
          const arrow = word.querySelector('.fold-arrow')!
          return getComputedStyle(arrow).color === getComputedStyle(word).color
        })
      expect(await arrowMatchesWord()).toBe(true)
      await toggle.hover()
      expect(await arrowMatchesWord()).toBe(true)
      await toggle.scrollIntoViewIfNeeded()
      await page.evaluate(captureRestGeometry)
      await toggle.focus()
      await page.keyboard.press('Shift')
      expect(
        (await page.evaluate(auditFocusedRing, platformTextLayoutClearanceTolerance)).issues,
      ).toEqual([])
      const before = await card.locator('.resources-item-source-head').boundingBox()
      const bounds = (await toggle.boundingBox())!
      const headBounds = (await card.locator('.resources-item-source-head').boundingBox())!
      expect(bounds.width).toBeGreaterThanOrEqual(headBounds.width)
      for (const x of [1, bounds.width / 2, bounds.width - 1]) {
        await toggle.click({ position: { x, y: bounds.height / 2 } })
        await expect(toggle).toHaveAttribute('aria-expanded', 'true')
        await expect(card.locator('.cost-line')).toHaveCount(3)
        expect(await card.locator('.resources-item-source-head').boundingBox()).toEqual(before)
        await toggle.click({ position: { x, y: bounds.height / 2 } })
        await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      }
      await toggle.click()
      await page.evaluate(captureRestGeometry)
      await page.keyboard.press('Shift')
      expect(
        (await page.evaluate(auditFocusedRing, platformTextLayoutClearanceTolerance)).issues,
      ).toEqual([])
      expect(await card.locator('.resources-item-source-head').boundingBox()).toEqual(before)
    }
  })

  test(`cost lists align quantities, names and wrapped lines in both card variants at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    await expect(page.locator('.cost-line').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (const toggle of await page
      .locator('.resources-item-source-row > .fold__line .fold__control')
      .all())
      await toggle.click()
    for (const variant of ['pane', 'hover']) {
      const priceGaps = await page
        .locator(`.detail-card--${variant} .resources-item-source-price`)
        .evaluateAll((prices) =>
          prices.map((price) => {
            const line = price.closest('.fold__rest')?.previousElementSibling
            return (
              price.getBoundingClientRect().top -
              (line ?? price.previousElementSibling!).getBoundingClientRect().bottom
            )
          }),
        )
      expect(priceGaps.length).toBeGreaterThan(0)
      for (const gap of priceGaps) expect.soft(gap, `${variant} price block`).toBeCloseTo(5)
      const lists = await page
        .locator(`.component-gallery__figure .detail-card--${variant}`)
        .evaluateAll((cards) => {
          type TextLineBounds = {
            left: number
            right: number
            top: number
            bottom: number
            baseline: number
          }
          const textLines = (element: Element): TextLineBounds[] => {
            const context = document.createElement('canvas').getContext('2d')!
            const glyphs: TextLineBounds[] = []
            const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              const style = getComputedStyle(node.parentElement!)
              context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
              const metrics = context.measureText(node.textContent!)
              for (let index = 0; index < node.textContent!.length; index++) {
                if (/\s/.test(node.textContent![index])) continue
                const range = document.createRange()
                range.setStart(node, index)
                range.setEnd(node, index + 1)
                const rect = range.getBoundingClientRect()
                glyphs.push({
                  left: rect.left,
                  right: rect.right,
                  top: rect.top,
                  bottom: rect.bottom,
                  baseline:
                    rect.top +
                    (rect.height - metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) /
                      2 +
                    metrics.fontBoundingBoxAscent,
                })
              }
            }
            return glyphs.reduce<typeof glyphs>((lines, glyph) => {
              const line = lines.find((line) => Math.abs(line.baseline - glyph.baseline) < 0.5)
              if (line) {
                line.left = Math.min(line.left, glyph.left)
                line.right = Math.max(line.right, glyph.right)
              } else lines.push({ ...glyph })
              return lines
            }, [])
          }
          return cards.flatMap((card) =>
            [
              ...new Set(
                [...card.querySelectorAll('.cost-line')].map(
                  (line) => line.closest('.cost-line-list') ?? line.parentElement!,
                ),
              ),
            ].map((list) => ({
              specimen: list.closest('.component-gallery__specimen')!.querySelector('h3')!
                .textContent,
              rows: [...list.querySelectorAll('.cost-line')].map((line) => {
                const quantity = line.querySelector('.cost-line__quantity')
                const name = line.querySelector('.cost-line__name')
                if (!quantity || !name) return null
                const cells = [...line.children].map((cell) => cell.getBoundingClientRect())
                return {
                  text: line.textContent,
                  quantity: textLines(quantity)[0],
                  name: textLines(name),
                  hasLink: Boolean(name.querySelector('.resources-hover-anchor')),
                  top: Math.min(...cells.map((cell) => cell.top)),
                  bottom: Math.max(...cells.map((cell) => cell.bottom)),
                }
              }),
            })),
          )
        })
      expect(lists.length).toBeGreaterThan(0)
      for (const list of lists) {
        expect(
          list.rows.every((row) => row !== null),
          `${variant}: ${list.specimen}`,
        ).toBe(true)
        const rows = list.rows.filter((row) => row !== null)
        const nameStarts = rows.map((row) => row.name[0].left)
        const quantityEnds = rows.map((row) => row.quantity.right)
        expect
          .soft(
            Math.max(...nameStarts) - Math.min(...nameStarts),
            `${variant}: ${list.specimen} names`,
          )
          .toBeLessThanOrEqual(0.5)
        expect
          .soft(
            Math.max(...quantityEnds) - Math.min(...quantityEnds),
            `${variant}: ${list.specimen} quantities`,
          )
          .toBeLessThanOrEqual(0.5)
        for (const [index, row] of rows.entries()) {
          expect
            .soft(
              Math.abs(row.quantity.baseline - row.name[0].baseline),
              `${variant}: ${row.text} baseline`,
            )
            .toBeLessThanOrEqual(0.5)
          for (const continuation of row.name.slice(1))
            expect
              .soft(Math.abs(continuation.left - row.name[0].left), `${variant}: ${row.text} wrap`)
              .toBeLessThanOrEqual(0.5)
          if (index > 0)
            expect
              .soft(Math.abs(row.top - rows[index - 1].bottom - 5), `${variant}: ${row.text} gap`)
              .toBeLessThanOrEqual(0.25)
        }
        if (width === 375 && list.specimen === 'Mixed prices and wrapped names') {
          expect(rows.some((row) => row.hasLink && row.name.length > 1)).toBe(true)
          expect(rows.some((row) => !row.hasLink && row.name.length > 1)).toBe(true)
        }
      }
    }
  })
}

test('every gallery cost line uses the shared cost list', async ({ page }) => {
  await page.goto('/dev/components')
  await expect(page.locator('.cost-line').first()).toBeVisible()
  for (const toggle of await page
    .locator('.resources-item-source-row > .fold__line .fold__control')
    .all())
    await toggle.click()
  const bypasses = await page.locator('.component-gallery__figure *').evaluateAll((elements) =>
    elements
      .filter(
        (element) =>
          /^\d+ × \S/.test(element.textContent ?? '') &&
          ![...element.children].some((child) => /^\d+ × \S/.test(child.textContent ?? '')),
      )
      .filter((element) => !element.matches('.cost-line-list .cost-line'))
      .map((element) => ({
        tag: element.tagName,
        className: element.className,
        text: element.textContent,
      })),
  )
  expect(bypasses).toEqual([])
})

for (const width of [1440, 375]) {
  test(`vendor prices use full-width cost lists below item names at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Vendor accepted items', exact: true }),
    })
    await expect(specimen).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const more = specimen.locator(
      '[data-section-key="items"] > .fold__line .fold__control[aria-expanded="false"]',
    )
    while (await more.count()) await more.first().click()
    for (const variant of ['pane', 'hover']) {
      const rows = await specimen
        .locator(`.detail-card--${variant} [data-section-key="items"] .resources-source-item-row`)
        .evaluateAll((rows) =>
          rows
            .filter((row) => row.querySelector('.cost-line-list'))
            .map((row) => {
              const nameRange = document.createRange()
              nameRange.selectNodeContents(row.firstElementChild!)
              const nameLineCount = new Set([...nameRange.getClientRects()].map((rect) => rect.top))
                .size
              const name = row.firstElementChild!.getBoundingClientRect()
              const price = row.querySelector('.cost-line-list')!.getBoundingClientRect()
              const rowBox = row.getBoundingClientRect()
              const style = getComputedStyle(row)
              return {
                name: row.firstElementChild!.textContent,
                nameWidth: name.width,
                nameLineCount,
                nameClipped:
                  row.firstElementChild!.scrollWidth > row.firstElementChild!.clientWidth,
                gap: price.top - name.bottom,
                leftGap:
                  price.left -
                  rowBox.left -
                  parseFloat(style.paddingLeft) -
                  parseFloat(style.borderLeftWidth),
                rightGap:
                  rowBox.right -
                  price.right -
                  parseFloat(style.paddingRight) -
                  parseFloat(style.borderRightWidth),
                wrapped: [...row.querySelectorAll('.cost-line__name')].some(
                  (cell) =>
                    cell.getBoundingClientRect().height >
                    parseFloat(getComputedStyle(cell).lineHeight) + 0.5,
                ),
              }
            }),
        )
      expect(rows.length, variant).toBeGreaterThan(0)
      for (const row of rows) {
        expect.soft(row.gap, `${variant}: ${row.name}`).toBeCloseTo(5)
        expect.soft(Math.abs(row.leftGap), `${variant}: ${row.name} left`).toBeLessThanOrEqual(0.5)
        expect
          .soft(Math.abs(row.rightGap), `${variant}: ${row.name} right`)
          .toBeLessThanOrEqual(0.5)
        if (width === 1440)
          expect.soft(row.nameWidth, `${variant}: ${row.name}`).toBeGreaterThanOrEqual(200)
      }
      if (width === 375) {
        expect(
          rows.some((row) => row.nameLineCount > 1),
          variant,
        ).toBe(true)
        expect(
          rows.filter((row) => row.nameClipped),
          variant,
        ).toEqual([])
        expect(
          rows.some((row) => row.wrapped),
          variant,
        ).toBe(true)
      }
    }
  })
}

test('long Accepted items names wrap from the same left edge in both card variants', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 })
  await page.goto('/dev/components')
  await expect(page.locator('[data-section-key="accepted-items"]').first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const variant of ['pane', 'hover']) {
    const counts = await page
      .locator(
        `.detail-card--${variant} [data-section-key="accepted-items"] .resources-source-item-details .separated-facts`,
      )
      .evaluateAll((elements) =>
        elements.map((element) => {
          const range = document.createRange()
          range.selectNodeContents(element)
          return {
            text: element.textContent,
            lineCount: new Set([...range.getClientRects()].map((rect) => rect.top)).size,
          }
        }),
      )
    expect(counts.length).toBeGreaterThan(0)
    for (const count of counts) expect(count.lineCount, count.text ?? variant).toBe(1)
    const names = await page
      .locator(
        `.detail-card--${variant} [data-section-key="accepted-items"] .resources-hover-anchor`,
      )
      .evaluateAll((anchors) =>
        anchors.map((anchor) => {
          const range = document.createRange()
          range.selectNodeContents(anchor)
          const lines = new Map<number, number>()
          for (const rect of range.getClientRects())
            lines.set(rect.top, Math.min(lines.get(rect.top) ?? Infinity, rect.left))
          return { name: anchor.textContent, lines: [...lines.values()] }
        }),
      )
    expect(
      names.some((name) => name.lines.length > 1),
      variant,
    ).toBe(true)
    for (const name of names)
      expect(
        Math.max(...name.lines) - Math.min(...name.lines),
        name.name ?? variant,
      ).toBeLessThanOrEqual(0.5)
  }
})

for (const width of [1440, 375]) {
  test(`recipe boundaries are stronger than cost line spacing in pane and tooltip at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Recipe outputs and costs', exact: true }),
    })
    await expect(specimen).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const moreRecipes = specimen.locator(
      '[data-section-key="recipes"] > .fold__line .fold__control',
    )
    for (const button of await moreRecipes.all()) await button.click()
    const foldedOutputs = specimen.locator(
      '.resources-recipe-row__makes .fold__control[aria-expanded="false"]',
    )
    expect(await foldedOutputs.count()).toBe(4)
    while (await foldedOutputs.count()) await foldedOutputs.first().click()
    const choiceIndents = await specimen
      .locator('.resources-recipe-row__choices-heading')
      .evaluateAll((headings) =>
        headings.flatMap((heading) =>
          [...heading.parentElement!.querySelectorAll('li, .fold__action')].map(
            (choice) => choice.getBoundingClientRect().left - heading.getBoundingClientRect().left,
          ),
        ),
      )
    expect(choiceIndents.length).toBeGreaterThan(2)
    expect(Math.min(...choiceIndents)).toBeGreaterThanOrEqual(8)
    for (const variant of ['pane', 'hover']) {
      const spacing = await specimen.locator(`.detail-card--${variant}`).evaluate((card) => {
        const rows = [...card.querySelectorAll('.resources-recipe-row')]
        const lineBounds = (line: Element): { top: number; bottom: number } => {
          const cells = [...line.children].map((cell) => cell.getBoundingClientRect())
          return {
            top: Math.min(...cells.map((cell) => cell.top)),
            bottom: Math.max(...cells.map((cell) => cell.bottom)),
          }
        }
        return {
          costs: rows.flatMap((row) => {
            const lines = [...row.querySelectorAll('.cost-line')]
            return lines
              .slice(1)
              .map((line, index) => lineBounds(line).top - lineBounds(lines[index]).bottom)
          }),
          recipes: rows.slice(1).map((row, index) => ({
            name: row.querySelector('.resources-recipe-row__name')!.textContent,
            gap:
              row.firstElementChild!.getBoundingClientRect().top -
              rows[index].lastElementChild!.getBoundingClientRect().bottom,
          })),
        }
      })
      expect(spacing.costs.length).toBeGreaterThan(0)
      expect(spacing.recipes.length).toBeGreaterThan(1)
      for (const { name, gap } of spacing.recipes)
        expect.soft(gap, `${variant}: before ${name}`).toBeGreaterThan(Math.max(...spacing.costs))
    }
  })
}

const pickerPartitionCount = 8

for (const partition of Array.from({ length: pickerPartitionCount }, (_, index) => index)) {
  test.describe(`gallery picker partition ${partition + 1}`, () => {
    test.describe.configure({ mode: 'default' })
    let page: Page
    let slots: { title: string; key: string; isPicked: boolean }[]
    const requests: string[] = []
    test.beforeAll(async ({ browser }) => {
      page = await browser.newPage()
      await page.route('**/v1/**', async (route) => {
        requests.push(route.request().url())
        await route.fulfill({ status: 500, body: 'Unexpected gallery API request' })
      })
      await page.goto('/dev/components')
      slots = await page.evaluate(async () => {
        const itemsPath = '/src/features/resources/dev/galleryItems.ts'
        const specimensPath = '/src/features/resources/dev/gallerySpecimens.ts'
        const rowsPath = '/src/features/resources/components/detail/effectRows.ts'
        const { galleryItemBySlug } = (await import(
          itemsPath
        )) as typeof import('../src/features/resources/dev/galleryItems')
        const { GALLERY_SPECIMENS } = (await import(
          specimensPath
        )) as typeof import('../src/features/resources/dev/gallerySpecimens')
        const { itemSlotRows } = (await import(
          rowsPath
        )) as typeof import('../src/features/resources/components/detail/effectRows')
        return GALLERY_SPECIMENS.flatMap((specimen) =>
          specimen.section === 'augments' && 'itemSlug' in specimen && specimen.itemSlug
            ? itemSlotRows(galleryItemBySlug(specimen.itemSlug), specimen.socketPicks).flatMap(
                (row) =>
                  row.socket?.choiceAddress
                    ? [
                        {
                          title: specimen.title,
                          key: row.key,
                          isPicked: specimen.socketPicks?.has(row.key) ?? false,
                        },
                      ]
                    : [],
              )
            : [],
        )
      })
      expect(slots.length).toBeGreaterThan(0)
    })
    test.afterAll(async () => page.close())
    for (const searchKind of ['initial', 'arbitrary', 'case variant', 'empty'] as const) {
      for (const batch of [0, 1]) {
        test(`every gallery slot picker uses seeded choices for ${searchKind} in part ${partition + 1}, batch ${batch + 1}`, async () => {
          const assigned = slots.filter((_, index) => index % pickerPartitionCount === partition)
          for (const [index, slot] of assigned.entries()) {
            if (index % 2 !== batch) continue
            const specimen = page.locator(
              `.component-gallery__specimen:has(h3:text-is(${JSON.stringify(slot.title)}))`,
            )
            const row = specimen.locator(`.detail-card--pane [data-row-key="${slot.key}"]`)
            await row.click()
            const picker = page.locator('.resources-socket-picker')
            const { names, selected, marked } = await picker
              .filter({
                visible: true,
                hasNotText: 'Loading choices…',
                has: page.getByRole('searchbox').and(page.locator(':focus')),
              })
              .evaluate((menu) => ({
                names: Array.from(
                  menu.querySelectorAll('.resources-socket-choice__name > span:first-child'),
                  (el) => el.textContent ?? '',
                ),
                selected: menu.querySelector('[aria-pressed=true] .resources-choice-heading')
                  ?.textContent,
                marked: menu.querySelectorAll('.resources-socket-choice:has(mark)').length,
              }))
            if (slot.title === 'Picked matching choice' && slot.isPicked) expect(marked).toBe(1)
            if (searchKind !== 'initial') {
              const query =
                searchKind === 'arbitrary'
                  ? 'Defense'
                  : searchKind === 'empty'
                    ? 'no seeded choice 3491'
                    : (names[0]?.slice(0, 4).toUpperCase() ?? 'UNSEEDED')
              await picker.getByRole('searchbox').fill(query)
              const expected = names.filter((name) =>
                name.toLowerCase().includes(query.toLowerCase()),
              )
              const isEmpty = expected.length === 0
              if (selected && !expected.includes(selected)) expected.unshift(selected)
              await expect(
                picker.locator('.resources-socket-choice__name > span:first-child'),
              ).toHaveText(expected)
              if (isEmpty)
                await expect(picker.getByText('Nothing matches that filter.')).toBeVisible()
              expect(requests, `${slot.title}: ${slot.key}: ${query}`).toEqual([])
            }
            expect(requests, `${slot.title}: ${slot.key}`).toEqual([])
            await page.keyboard.press('Escape')
            await expect(page.locator('body').filter({ hasNot: picker }).locator(row)).toBeFocused()
          }
          expect(requests).toEqual([])
        })
      }
    }
  })
}

for (const cardState of ['ordinary', 'pinned']) {
  test(`leaving the gallery with a set card (${cardState}) keeps seeded slugs local`, async ({
    page,
  }) => {
    const apiRequests: string[] = []
    await page.route('**/v1/**', async (route) => {
      apiRequests.push(route.request().url())
      await route.fulfill({ status: 500, body: 'Unexpected gallery API request' })
    })
    await page.goto('/dev/components')
    const gallerySet = await page.evaluate(async () => {
      const modulePath = '/src/features/resources/dev/galleryItems.ts'
      const { GALLERY_SETS, gallerySlug } = (await import(
        modulePath
      )) as typeof import('../src/features/resources/dev/galleryItems')
      const set = GALLERY_SETS.find((set) => set.slug === gallerySlug('moonlit-guard'))!
      return { name: set.name, slug: set.slug }
    })
    const documentTimeOrigin = await page.evaluate(() => performance.timeOrigin)
    await page.getByText(gallerySet.name, { exact: true }).first().hover()
    const setCard = page.locator('.hover-card[data-kind="set"]')
    await expect(setCard.locator('.detail-card__name')).toHaveText(gallerySet.name)
    if (cardState === 'pinned') {
      await page.keyboard.press('Alt')
      await expect(setCard).toHaveClass(/hover-card--pinned/)
    }
    await expect(setCard).toBeVisible()
    await page
      .getByRole('link', { name: 'Settings', exact: true })
      .evaluate((link) => (link as HTMLAnchorElement).click())
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
    await expect(page.locator('.component-gallery')).toHaveCount(0)
    await expect.soft(page.locator('.hover-card')).toHaveCount(0)
    const navigationBarrierStatus = await page.evaluate(async () => {
      const response = await fetch('/__development_ready', { cache: 'no-store' })
      return response.status
    })
    expect(navigationBarrierStatus).toBe(200)
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentTimeOrigin)
    expect(apiRequests, `Leaving must not request the seeded set ${gallerySet.slug}`).toEqual([])
  })
}

test.describe('gallery with seeded data', () => {
  test.describe.configure({ mode: 'default' })
  let page: Page
  const apiRequests: string[] = []
  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage()
    await page.route('**/v1/**', async (route) => {
      apiRequests.push(route.request().url())
      await route.fulfill({ status: 500, body: 'Unexpected gallery API request' })
    })
    await page.goto('/dev/components')
  })
  test.afterAll(async () => page.close())
  test('every gallery section uses seeded data without requesting the API', async () => {
    await expect(
      page.getByRole('heading', { name: 'Interface components', exact: true }),
    ).toBeVisible()
    for (const section of COMPONENT_GALLERY_SECTIONS) {
      await page.getByRole('link', { name: section.label, exact: true }).click()
      await expect(
        page
          .locator(`header#${section.id}`)
          .getByRole('heading', { name: section.label, exact: true, level: 2 }),
      ).toBeInViewport()
    }
    expect(apiRequests).toEqual([])
  })
  test('gallery cards and filters use seeded data without requesting the API', async () => {
    await page
      .getByRole('link', {
        name: COMPONENT_GALLERY_SECTIONS.find((section) => section.id === 'sources')!.label,
        exact: true,
      })
      .click()
    const pricedSpecimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', {
        name: 'Vendor, crafting, challenge, event and starter',
        exact: true,
      }),
    })
    const { listLine, definition } = await page.evaluate(async () => {
      const modulePath = '/src/features/resources/dev/galleryItems.ts'
      const { galleryItemBySlug, gallerySlug, gallerySourceDetail } = (await import(
        modulePath
      )) as typeof import('../src/features/resources/dev/galleryItems')
      const item = galleryItemBySlug(gallerySlug('vendor-and-crafted'))
      const vendor = item.sourcesBeyondQuests.find((source) => source.kind === 'vendor')!
      const listLine = vendor.price.find((line) => line.kind === 'item_list')!
      return {
        listLine,
        definition: gallerySourceDetail('vendor', vendor.slug!, vendor.name).itemLists.find(
          (list) => list.slug === listLine.slug,
        ),
      }
    })
    const listPrice = `${listLine.quantity} × ${listLine.name}`
    for (const variant of ['pane', 'hover']) {
      const card = pricedSpecimen.locator(`.detail-card--${variant}`)
      await card.getByRole('button', { name: /ingredients Show$/ }).click()
      await expect(card.locator('.cost-line').filter({ hasText: listPrice })).toBeVisible()
    }
    await pricedSpecimen
      .locator('.detail-card--pane .cost-line .resources-hover-anchor')
      .filter({ hasText: listLine.name })
      .hover()
    const listCard = page.locator('.hover-card[data-kind="itemList"]')
    await expect(listCard.locator('.detail-card__name')).toHaveText(listLine.name)
    expect(definition).toBeDefined()
    await expect(
      listCard.getByText(`+${definition!.items.length - 5} more`, { exact: true }),
    ).toBeVisible()
    await expect(listCard.locator('.resources-hover-row')).toHaveCount(5)
    await pricedSpecimen.getByText('Raam Lukress', { exact: true }).first().hover()
    const vendorCard = page.getByRole('dialog').filter({
      has: page.getByRole('heading', { name: 'Raam Lukress', exact: true }),
    })
    await expect(vendorCard.getByText(listPrice, { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Item filters', exact: true }).click()
    const appliedSpecimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Applied with match modes', exact: true }),
    })
    await appliedSpecimen.getByRole('button', { name: 'Show applied, 6', exact: true }).click()
    await expect(
      appliedSpecimen.getByRole('button', { name: 'Remove Raid: A gallery raid', exact: true }),
    ).toBeVisible()
    await expect(
      appliedSpecimen.getByRole('button', {
        name: 'Remove Crafting system: Thunder-Forged',
        exact: true,
      }),
    ).toBeVisible()
    const rejectedSpecimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Rejected saved value', exact: true }),
    })
    await expect(
      rejectedSpecimen.getByText('Pack: "Renamed pack" is no longer in the game data.', {
        exact: true,
      }),
    ).toBeVisible()
    await rejectedSpecimen.getByRole('button', { name: 'Remove from Pack', exact: true }).click()
    await expect(rejectedSpecimen.getByRole('status')).toHaveCount(0)
    await rejectedSpecimen.getByRole('button', { name: 'Show applied, 1', exact: true }).click()
    await expect(
      rejectedSpecimen.getByRole('button', { name: 'Remove Pack: Sharn', exact: true }),
    ).toBeVisible()
    await expect(
      rejectedSpecimen.getByRole('button', { name: 'Remove Pack: Renamed pack', exact: true }),
    ).toHaveCount(0)
    expect(apiRequests).toEqual([])
  })
})

for (const width of [375, 1440]) {
  for (const [index, scopes] of galleryFocusGroups().entries()) {
    test.describe(`capped gallery walks at ${width}px group ${index + 1}`, () => {
      const startWalk = shareGalleryWalkPage({ width, height: 600 })
      for (const scope of scopes) {
        test(`capped gallery cards keep their anchors clear at ${width}px in ${scope.section} part ${scope.partition + 1}`, async () => {
          const page = await startWalk(scope)
          const testInfo = test.info()
          const candidateCount = await page
            .locator('a[href], button, input, select, textarea, [tabindex], .app-content')
            .count()
          const assignedStopCount = await page.locator('[data-gallery-focus-walk]').count()
          const visited = new Set<string>()
          const measurements = []
          let pinnedCount = 0
          let didWrap = false
          for (let index = 0; index <= candidateCount; index++) {
            await page.evaluate(captureRestGeometry)
            await page.keyboard.press('Tab')
            const position = await galleryFocusStop(page, scope)
            if (position === 'outside') {
              didWrap = true
              break
            }
            if (position === 'skip') continue
            const stop = await page.evaluate(() => {
              const element = document.activeElement!
              const path: number[] = []
              for (let node = element; node.parentElement; node = node.parentElement)
                path.unshift([...node.parentElement.children].indexOf(node))
              return {
                stop: `${element.tagName}.${element.className} ${element.textContent?.trim().slice(0, 35)}`,
                stopPath: element === document.body ? 'body' : path.join('.'),
                doesOpenCard: element.matches(
                  '.resources-hover-anchor, .ledger-row[data-hover-card-kind]',
                ),
              }
            })
            if ((stop.stopPath === 'body' && visited.size > 5) || visited.has(stop.stopPath)) {
              didWrap = true
              break
            }
            visited.add(stop.stopPath)
            if (!stop.doesOpenCard) continue
            const geometryHandle = await page.waitForFunction(() => {
              const element = [
                ...document.querySelectorAll('.hover-card:not(.hover-card--preview)'),
              ].at(-1)
              if (
                !element ||
                getComputedStyle(element).visibility !== 'visible' ||
                element.getBoundingClientRect().width <= 0 ||
                element.getBoundingClientRect().height <= 0
              )
                return null
              const anchor = document.activeElement!.getBoundingClientRect()
              const card = element.getBoundingClientRect()
              const style = getComputedStyle(element)
              const contentHeight =
                element.querySelector('.hover-card__content')!.getBoundingClientRect().height +
                parseFloat(style.paddingTop) +
                parseFloat(style.paddingBottom) +
                parseFloat(style.borderTopWidth) +
                parseFloat(style.borderBottomWidth)
              const isCapped =
                contentHeight > Math.max(anchor.top - 8 - 6, innerHeight - 8 - anchor.bottom - 6)
              return {
                isCapped,
                top: card.top,
                left: card.left,
                height: card.height,
                contentHeight,
                gap:
                  card.bottom <= anchor.top
                    ? anchor.top - card.bottom
                    : card.top >= anchor.bottom
                      ? card.top - anchor.bottom
                      : null,
              }
            })
            const geometry = (await geometryHandle.jsonValue())!
            const audit = await page.evaluate(
              auditFocusedRing,
              platformTextLayoutClearanceTolerance,
            )
            measurements.push({
              stop: stop.stop,
              path: stop.stopPath,
              ...geometry,
              issues: audit.issues,
            })
            expect.soft(audit.issues, stop.stop).toEqual([])
            if (geometry.isCapped && pinnedCount === 0) {
              const anchor = await page.locator(':focus').elementHandle()
              await page.keyboard.press('Alt')
              await expect(page.locator('.hover-card--pinned')).toBeVisible()
              await anchor!.focus()
              expect
                .soft(
                  (await page.evaluate(auditFocusedRing, platformTextLayoutClearanceTolerance))
                    .issues,
                  `pinned ${stop.stop}`,
                )
                .toEqual([])
              pinnedCount++
              await page.keyboard.press('Escape')
            }
          }
          const path = testInfo.outputPath('capped-card-measurements.json')
          await writeFile(path, JSON.stringify(measurements, null, 2))
          await testInfo.attach('capped-card-measurements', {
            path,
            contentType: 'application/json',
          })
          expect(didWrap).toBe(true)
          const cappedCount = measurements.filter((measurement) => measurement.isCapped).length
          if (scope.section !== 'shell') expect(visited.size).toBe(assignedStopCount)
          if (scope.section === 'source-cards' && scope.partition === 0)
            expect(cappedCount).toBeGreaterThan(0)
          expect(pinnedCount).toBe(Math.min(1, cappedCount))
          console.info(
            `${width}px capped card stops: ${measurements.filter((measurement) => measurement.isCapped).length}`,
          )
        })
      }
    })
  }
}
