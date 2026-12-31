import { expect, test, type Page, type Locator } from '@playwright/test'
import type { CardPiece } from '../src/components/cardPiece'
import { CARD_KIND_LABELS } from '../src/features/resources/components/detail/cardKindLabels'
import { OWN_LAYOUT_SECTIONS } from '../src/features/resources/components/detail/ownLayoutSections'
import { CARD_CONTAINERS, CARD_LOOKS, type CardBox, type CardLook } from './cardLooks'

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
  await page.mouse.move(0, 0)
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  for (const variant of ['pane', 'hover'] as const) {
    const cardsInView = cards.locator('.detail-card--' + variant)
    const kinds = await cardsInView.evaluateAll((roots) =>
      roots.map(
        (root) => root.closest<HTMLElement>('.component-gallery__specimen')?.dataset.cardKind,
      ),
    )
    expect.soft([...new Set(kinds)].sort(), variant).toEqual(Object.keys(CARD_KIND_LABELS).sort())
    const otherSpecimens = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', {
        name: /^(Filled colorless socket|Noted damage lines)$/,
      }),
    })
    const issues = await cardsInView
      .or(otherSpecimens.locator('.detail-card--' + variant))
      .evaluateAll(
        (roots, { looks, containers, ownLayouts, variant }) => {
          const found = new Set<string>()
          const failures = new Set<string>()
          const boxes = new Set<Element>()
          const boxRules = Object.entries(containers)
          const probe = document.createElement('span')
          probe.hidden = true
          document.body.append(probe)
          const styles = new Map<string, Record<string, string>>()
          function expected(
            look: CardLook,
            isLinked: boolean,
            isNumeric: boolean,
          ): Record<string, string> {
            const key = JSON.stringify([look, isLinked, isNumeric])
            const known = styles.get(key)
            if (known) return known
            const size = typeof look.size === 'string' ? look.size : look.size[variant]
            const scale = isNumeric ? (look.digits ?? 1) : 1
            Object.assign(probe.style, {
              color: isLinked && look.link && look.link !== 'inherit' ? look.link : look.color,
              fontSize: `calc(var(--fs-${size}) * ${scale})`,
              fontWeight: `var(--fw-${look.weight ?? 'regular'})`,
              fontFamily: look.isMonospaced || isNumeric ? 'var(--font-mono)' : 'var(--font-ui)',
              letterSpacing: look.spacing ? `var(--ls-${look.spacing})` : 'normal',
              textTransform: look.isUppercase ? 'uppercase' : 'none',
            })
            const computed = getComputedStyle(probe)
            const values: Record<string, string> = {}
            for (const property of [
              'color',
              'font-size',
              'font-weight',
              'font-family',
              'letter-spacing',
              'text-transform',
            ])
              values[property] = computed.getPropertyValue(property)
            styles.set(key, values)
            return values
          }
          function expectedBox(box: CardBox): Record<string, string> {
            const key = JSON.stringify(box)
            const known = styles.get(key)
            if (known) return known
            Object.assign(probe.style, {
              background: box.background ?? 'transparent',
              backgroundImage: box.image ?? 'none',
              boxShadow: box.shadow ?? 'none',
              border: box.border ?? 'none',
              borderBottom: box.bottom ?? box.border ?? 'none',
            })
            const computed = getComputedStyle(probe)
            const values: Record<string, string> = {}
            for (const property of ['background-color', 'background-image', 'box-shadow'])
              values[property] = computed.getPropertyValue(property)
            for (const side of ['top', 'right', 'bottom', 'left']) {
              const property = 'border-' + side
              const border = computed.getPropertyValue(property)
              if (border.startsWith('0px none')) values[property + '-style'] = 'none'
              else values[property] = border
            }
            styles.set(key, values)
            return values
          }
          function compare(
            element: Element,
            context: string,
            wanted: Record<string, string>,
          ): void {
            const computed = getComputedStyle(element)
            for (const [property, target] of Object.entries(wanted)) {
              const actual = computed.getPropertyValue(property)
              if (actual !== target)
                failures.add(
                  `${context} ${property} on ${element.className || element.tagName} expected ${target}, found ${actual}`,
                )
            }
          }
          function pieceLook(node: HTMLElement, context: string): CardLook {
            const piece = node.dataset.cardPiece as CardPiece
            const look = looks[piece]
            if (!look.states) return look
            const state = Object.entries(look.states).find(([selector]) => node.matches(selector))
            if (!state || (state[1].only && state[1].only !== variant)) {
              failures.add(`${context} has no declared state for ${node.className}`)
              return look
            }
            found.add(piece + ' ' + state[0])
            return { ...look, ...state[1] }
          }
          function checkBox(node: HTMLElement, context: string): void {
            if (boxes.has(node)) return
            boxes.add(node)
            const rule = boxRules.find(([selector]) => node.matches(selector))
            if (rule) found.add(rule[0])
            const look =
              rule?.[1] ??
              (node.dataset.cardPiece && Object.hasOwn(looks, node.dataset.cardPiece)
                ? pieceLook(node, context)
                : {})
            compare(node, context, expectedBox(look))
          }
          const number = /^[+−-]?\d[\d,.]*%?(?:\s*\/\s*[+−-]?\d[\d,.]*%?)*$/
          const level = /^(ML|Level)\s+\d+(?:\s*\/\s*\d+)*$/
          const range = document.createRange()
          for (const root of roots) {
            const title = root.querySelector('.detail-card__name')!.textContent
            for (const part of root.querySelectorAll<HTMLElement>(
              '.detail-card__header,.detail-card__section',
            )) {
              const hasOwnLayout = ownLayouts.some((key) => key === part.dataset.sectionKey)
              checkBox(part, title)
              for (const row of part.querySelectorAll<HTMLElement>(
                '.hover-card-row,.ledger-row,.ledger-header-row,.cost-line,.resources-item-source-row,.resources-effect-group-member',
              )) {
                checkBox(
                  row,
                  `${title} ${part.dataset.sectionKey} "${row.textContent.trim().slice(0, 40)}"`,
                )
              }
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
                const context = `${title} ${piece ?? 'unmarked'} "${value}"`
                const isLevel =
                  level.test(value) ||
                  level.test(parent.textContent.trim()) ||
                  level.test(parent.parentElement?.textContent.trim() ?? '')
                if (isLevel && piece !== 'level')
                  failures.add(`${context} expected level prefix and digits`)
                if (!marked || !Object.hasOwn(looks, piece)) {
                  if (!hasOwnLayout || marked) failures.add(`${context} expected a card piece`)
                  continue
                }
                found.add(piece)
                const look = pieceLook(marked, context)
                const isLinked = !!parent.closest('[data-card-name]')
                if (look.isLinkRequired && !isLinked) failures.add(`${context} expected a link`)
                if (look.link) found.add(piece + (isLinked ? ' linked' : ' plain'))
                const isNumeric =
                  number.test(value) &&
                  (piece === 'level' ||
                    !!parent.closest(
                      '.detail-card__fact,.resources-source-item-row,.detail-value-row',
                    ))
                if (
                  piece === 'level' &&
                  (!level.test(marked.textContent.trim()) ||
                    (!isNumeric && !/^(ML|Level)$/.test(value)))
                )
                  failures.add(`${context} expected separate level prefix and digits`)
                if (look.digits && isNumeric) found.add(piece + ' digits')
                compare(parent, context, expected(look, isLinked, isNumeric))
                for (let el: HTMLElement | null = parent; el && el !== part; el = el.parentElement)
                  checkBox(el, context)
              }
            }
          }
          probe.remove()
          for (const [selector, box] of boxRules) {
            if (found.has(selector) !== (!box.only || box.only === variant))
              failures.add(`${selector} unexpected presence in ${variant}: ${found.has(selector)}`)
          }
          for (const [name, look] of Object.entries(looks)) {
            const isRequired = !look.only || look.only === variant
            if (found.has(name) !== isRequired)
              failures.add(
                `${name} expected ${isRequired ? 'present' : 'absent'} in ${variant}, found ${isRequired ? 'none' : 'text'}`,
              )
            if (!isRequired) continue
            for (const state of [
              ...Object.keys(look.states ?? {}).filter(
                (key) => !look.states?.[key].only || look.states[key].only === variant,
              ),
              ...(look.link ? ['linked', 'plain'] : []),
              ...(look.digits ? ['digits'] : []),
            ])
              if (!found.has(name + ' ' + state))
                failures.add(`${name} expected state ${state} in ${variant}, found none`)
          }
          return [...failures]
        },
        {
          looks: CARD_LOOKS,
          containers: CARD_CONTAINERS,
          ownLayouts: OWN_LAYOUT_SECTIONS,
          variant,
        },
      )
    expect.soft(issues, variant).toEqual([])
  }
})

test('a linked fact lines up with the other values in its row', async () => {
  for (const variant of ['pane', 'hover']) {
    const row = cards.locator(
      `[data-card-kind="socket"] .detail-card--${variant} .detail-card__facts:has([data-card-name])`,
    )
    const tops = await row.evaluate((facts) =>
      Array.from(
        facts.querySelectorAll('[data-card-piece="fact-value"]'),
        (value) => value.getBoundingClientRect().top,
      ),
    )
    expect(tops.length, variant).toBeGreaterThan(1)
    expect.soft(new Set(tops).size, variant).toBe(1)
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
