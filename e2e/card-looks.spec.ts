import { expect, test } from '@playwright/test'
import type { CardPiece } from '../src/components/cardPiece'
import { CARD_KIND_LABELS } from '../src/features/resources/components/detail/cardKindLabels'

const inventory = [
  'kind',
  'name',
  'fact-label',
  'fact-value',
  'section-heading',
  'description',
  'enchantment-name',
  'bonus-type',
  'enchantment-value',
  'empty',
  'damage',
  'tier-heading',
  'level',
  'count',
  'count-label',
  'list-name',
  'list-facts',
  'row-count',
  'note',
  'ingredient-name',
] satisfies CardPiece[]

test('every kind shares the same card pieces in pane and hover', async ({ page }) => {
  await page.goto('/dev/components')
  const cards = page.locator('.page-section:has(> #cards)')
  await cards.waitFor()
  await page.evaluate(() => document.fonts.ready)
  await expect
    .poll(() =>
      cards.evaluate((root) => {
        const controls = root.querySelectorAll<HTMLElement>(
          '.fold__control[aria-expanded="false"],.ledger-row--collapsible[aria-expanded="false"]',
        )
        for (const control of controls) if (control.isConnected) control.click()
        return controls.length
      }),
    )
    .toBe(0)
  for (const variant of ['pane', 'hover']) {
    const cardsInView = cards.locator('.detail-card--' + variant)
    const kinds = await cardsInView.evaluateAll((roots) =>
      roots.map(
        (root) => root.closest<HTMLElement>('.component-gallery__specimen')?.dataset.cardKind,
      ),
    )
    expect.soft([...new Set(kinds)].sort(), variant).toEqual(Object.keys(CARD_KIND_LABELS).sort())
    const result = await cardsInView.evaluateAll((roots, pieces) => {
      const issues: string[] = []
      const appearances = new Map<string, string>()
      const names = new Set<string>()
      for (const root of roots) {
        const title = root.querySelector('.detail-card__name')!.textContent
        for (const element of root.querySelectorAll<HTMLElement>('[data-card-piece]')) {
          if (element.closest('.ledger-row--nested,.resources-effect-line')) continue
          const piece = element.dataset.cardPiece!
          names.add(piece)
          if (!pieces.some((name) => name === piece)) continue
          const style = getComputedStyle(element)
          let look = [
            style.fontFamily,
            style.fontSize,
            style.fontWeight,
            style.color,
            style.letterSpacing,
            style.textTransform,
          ]
          let key = piece
          if (piece === 'level') {
            const digits = element.querySelector('.num')!
            const numbers = getComputedStyle(digits)
            const ratio = parseFloat(numbers.fontSize) / parseFloat(style.fontSize)
            if (Math.abs(ratio - 0.92) > 0.001 || numbers.color !== style.color)
              issues.push(title + ' level ' + ratio)
            look = [numbers.fontFamily, ratio.toFixed(2)]
          }
          if (piece === 'note') key += ' ' + element.dataset.noteKind
          const current = look.join(' ')
          const previous = appearances.get(key)
          if (previous && previous !== current)
            issues.push(title + ' ' + key + ' ' + current + ' expected ' + previous)
          if (!previous) appearances.set(key, current)
          for (
            let parent: Element | null = element;
            parent &&
            !parent.matches(
              '.detail-card__header,.detail-card__section,.hover-card-row,.ledger-row,.ledger-header-row,.ledger-cell,.cost-line,.resources-item-source-row',
            );
            parent = parent.parentElement
          ) {
            const css = getComputedStyle(parent)
            if (
              css.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
              css.backgroundImage !== 'none' ||
              css.boxShadow !== 'none' ||
              [
                css.borderLeftWidth,
                css.borderRightWidth,
                css.borderTopWidth,
                css.borderBottomWidth,
              ].filter((width) => parseFloat(width) > 0).length > 1
            )
              issues.push(title + ' boxed ' + piece + ' by ' + parent.className)
          }
        }
      }
      return { issues: [...new Set(issues)], names: [...names] }
    }, inventory)
    expect.soft(result.issues, variant).toEqual([])
    expect
      .soft(
        inventory.filter((piece) => !result.names.includes(piece)),
        variant,
      )
      .toEqual([])
  }
})

test('slot words line up with Slots and only truncate in a narrow card', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/dev/components')
  const cards = page.locator('.page-section:has(> #cards)')
  await cards.waitFor()
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1440, 240]) {
    await page.setViewportSize({ width, height: 900 })
    for (const variant of ['pane', 'hover']) {
      const words = cards.locator(
        '.detail-card--' + variant + ' .resources-augment-slot-display .augment-slot-word-label',
      )
      const sizes = await words.evaluateAll((labels) =>
        labels.map((label) => {
          const fact = label.closest('.detail-card__fact')!
          const heading = fact.querySelector('[data-card-piece="fact-label"]')!
          const style = getComputedStyle(label)
          return {
            name: label.textContent,
            client: label.clientWidth,
            scroll: label.scrollWidth,
            available: fact.parentElement!.clientWidth,
            offset: label.getBoundingClientRect().left - heading.getBoundingClientRect().left,
            overflow: style.overflowX,
            textOverflow: style.textOverflow,
            whiteSpace: style.whiteSpace,
          }
        }),
      )
      expect(sizes.length, variant).toBeGreaterThan(0)
      if (width === 240)
        expect(
          sizes.some((size) => size.scroll > size.available),
          variant,
        ).toBe(true)
      for (const size of sizes) {
        const context = `${variant} ${width}px ${size.name}`
        expect.soft(size.offset, context).toBeCloseTo(0, 0)
        expect.soft(size.client, context).toBeLessThanOrEqual(size.available)
        if (width === 1440 || size.scroll <= size.available)
          expect.soft(size.scroll, context).toBeLessThanOrEqual(size.client)
        else
          expect.soft(size, context).toMatchObject({
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          })
      }
    }
  }
})
