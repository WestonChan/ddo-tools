import { expect, test, type Page, type Locator } from '@playwright/test'
import type { CardPiece } from '../src/components/cardPiece'
import { CARD_KIND_LABELS } from '../src/features/resources/components/detail/cardKindLabels'
import { OWN_LAYOUT_SECTIONS } from '../src/features/resources/components/detail/ownLayoutSections'
import { CARD_LOOKS, type CardLook } from './cardLooks'

test.describe.configure({ mode: 'default' })
let page: Page
let cards: Locator
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage()
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/dev/components')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  cards = page.locator('#cards').locator('..')
  await cards.waitFor()
  await page.evaluate(() => document.fonts.ready)
})
test.afterAll(async () => page.close())

test('every kind shares the same card pieces in pane and hover', async () => {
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
  for (const variant of ['pane', 'hover'] as const) {
    const cardsInView = cards.locator('.detail-card--' + variant)
    const kinds = await cardsInView.evaluateAll((roots) =>
      roots.map(
        (root) => root.closest<HTMLElement>('.component-gallery__specimen')?.dataset.cardKind,
      ),
    )
    expect.soft([...new Set(kinds)].sort(), variant).toEqual(Object.keys(CARD_KIND_LABELS).sort())
    const issues = await cardsInView.evaluateAll(
      (roots, { looks, ownLayouts, variant }) => {
        const found = new Set<string>()
        const failures = new Set<string>()
        const boxes = new Set<Element>()
        const boundary =
          '.detail-card__header,.detail-card__section,.hover-card-row,.ledger-row,.ledger-header-row,.cost-line,.resources-item-source-row,.resources-effect-group-member'
        const textProperties = [
          'color',
          'font-size',
          'font-weight',
          'font-family',
          'letter-spacing',
          'text-transform',
        ]
        const probe = document.createElement('span')
        probe.hidden = true
        document.body.append(probe)
        const styles = new Map<string, Record<string, string>>()
        function expected(
          look: CardLook,
          isLinked: boolean,
          hasDigits: boolean,
        ): Record<string, string> {
          const key = JSON.stringify([look, isLinked, hasDigits])
          const known = styles.get(key)
          if (known) return known
          const size = typeof look.size === 'string' ? look.size : look.size[variant]
          const scale = hasDigits ? (look.digits ?? 1) : 1
          Object.assign(probe.style, {
            color: isLinked && look.link && look.link !== 'inherit' ? look.link : look.color,
            fontSize: `calc(var(--fs-${size}) * ${scale})`,
            fontWeight: `var(--fw-${look.weight ?? 'regular'})`,
            fontFamily:
              look.isMonospaced || (hasDigits && look.digits)
                ? 'var(--font-mono)'
                : 'var(--font-ui)',
            letterSpacing: look.spacing ? `var(--ls-${look.spacing})` : 'normal',
            textTransform: look.isUppercase ? 'uppercase' : 'none',
            background: look.background ?? 'transparent',
            border: look.border ?? 'none',
            borderBottom: look.bottom ?? look.border ?? 'none',
          })
          const computed = getComputedStyle(probe)
          const values: Record<string, string> = {}
          for (const property of [
            ...textProperties,
            'background-color',
            'border-top',
            'border-right',
            'border-bottom',
            'border-left',
          ]) {
            values[property] = computed.getPropertyValue(property)
          }
          styles.set(key, values)
          return values
        }
        const pieceLook = (node: HTMLElement): CardLook => {
          const piece = node.dataset.cardPiece as CardPiece
          const look = looks[piece]
          const state = Object.entries(look.states ?? {}).find(([selector]) =>
            node.matches(selector),
          )
          return { ...look, ...state?.[1] }
        }
        const range = document.createRange()
        for (const root of roots) {
          const title = root.querySelector('.detail-card__name')!.textContent
          for (const part of root.querySelectorAll<HTMLElement>(
            '.detail-card__header,.detail-card__section',
          )) {
            const hasOwnLayout = ownLayouts.some((key) => key === part.dataset.sectionKey)
            const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT)
            for (let text = walker.nextNode(); text; text = walker.nextNode()) {
              const value = text.textContent?.trim()
              const parent = text.parentElement!
              if (!value) continue
              const start = text.textContent!.indexOf(value)
              range.setStart(text, start)
              range.setEnd(text, start + value.length)
              const bounds = range.getBoundingClientRect()
              if (!bounds.width || !bounds.height) continue
              let visible = parent
              while (visible.parentElement && getComputedStyle(visible).display === 'contents')
                visible = visible.parentElement
              if (!visible.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
                continue
              const marked = parent.closest<HTMLElement>('[data-card-piece]')
              const piece = marked?.dataset.cardPiece as CardPiece
              if (!marked || !Object.hasOwn(looks, piece)) {
                if (!hasOwnLayout || marked)
                  failures.add(
                    `${title} "${value}" expected a card piece, found ${piece ?? 'none'}`,
                  )
                continue
              }
              found.add(piece)
              const look = pieceLook(marked)
              const isLinked = !!parent.closest('[data-card-name]')
              const hasDigits = !!parent.closest('.num')
              if (piece === 'level' && !marked.querySelector('.num'))
                failures.add(
                  `${title} level "${marked.textContent}" expected .num digits, found none`,
                )
              const wanted = expected(look, isLinked, hasDigits)
              function compare(element: Element, property: string, target: string): void {
                const actual = getComputedStyle(element).getPropertyValue(property)
                if (actual !== target)
                  failures.add(
                    `${title} ${piece} "${value}" ${property} on ${element.className || element.tagName} expected ${target}, found ${actual}`,
                  )
              }
              for (const property of textProperties) {
                compare(parent, property, wanted[property])
              }
              for (
                let el: HTMLElement | null = parent;
                el && !el.matches(boundary);
                el = el.parentElement
              ) {
                if (boxes.has(el)) break
                boxes.add(el)
                const box =
                  el.dataset.cardPiece && Object.hasOwn(looks, el.dataset.cardPiece)
                    ? expected(pieceLook(el), false, false)
                    : null
                compare(el, 'background-color', box?.['background-color'] ?? 'rgba(0, 0, 0, 0)')
                compare(el, 'background-image', 'none')
                compare(el, 'box-shadow', 'none')
                for (const side of ['top', 'right', 'bottom', 'left']) {
                  const property = 'border-' + side
                  if (box && !box[property].startsWith('0px none'))
                    compare(el, property, box[property])
                  else compare(el, property + '-style', 'none')
                }
              }
            }
          }
        }
        probe.remove()
        for (const [name, look] of Object.entries(looks)) {
          const isRequired = !look.only || look.only === variant
          if (found.has(name) !== isRequired)
            failures.add(
              `${name} expected ${isRequired ? 'present' : 'absent'} in ${variant}, found ${isRequired ? 'none' : 'text'}`,
            )
        }
        return [...failures]
      },
      { looks: CARD_LOOKS, ownLayouts: OWN_LAYOUT_SECTIONS, variant },
    )
    expect.soft(issues, variant).toEqual([])
  }
})

test('slot words line up with Slots and only truncate in a narrow card', async () => {
  for (const width of [1440, 240]) {
    if (width !== page.viewportSize()?.width) await page.setViewportSize({ width, height: 900 })
    const measured = await cards.evaluate((section) =>
      Array.from(
        section.querySelectorAll<HTMLElement>(
          '.resources-augment-slot-display .augment-slot-word-label',
        ),
        (label) => {
          const fact = label.closest('.detail-card__fact')!
          const heading = fact.querySelector('[data-card-piece="fact-label"]')!
          const style = getComputedStyle(label)
          return {
            variant: label.closest('.detail-card--pane')
              ? 'pane'
              : label.closest('.detail-card--hover')
                ? 'hover'
                : null,
            name: label.textContent,
            client: label.clientWidth,
            scroll: label.scrollWidth,
            available: fact.parentElement!.clientWidth,
            offset: label.getBoundingClientRect().left - heading.getBoundingClientRect().left,
            overflow: style.overflowX,
            textOverflow: style.textOverflow,
            whiteSpace: style.whiteSpace,
          }
        },
      ),
    )
    for (const variant of ['pane', 'hover']) {
      const sizes = measured.filter((size) => size.variant === variant)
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
