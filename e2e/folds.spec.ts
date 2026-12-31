import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'
import capturedChime from '../src/features/resources/queries/fixtures/item-epic-blasting-chime.json' with { type: 'json' }
import capturedTierTwo from '../src/features/resources/queries/fixtures/options-vaults-blasting-chime.json' with { type: 'json' }
import capturedTierThree from '../src/features/resources/queries/fixtures/options-vaults-blasting-chime-tier-three.json' with { type: 'json' }
import capturedRing from '../src/features/resources/queries/fixtures/item-adversion.json' with { type: 'json' }
import capturedRunearm from '../src/features/resources/queries/fixtures/item-blight-inferno.json' with { type: 'json' }
import capturedSet from '../src/features/resources/queries/fixtures/set-adherent-of-the-mists-set-heroic.json' with { type: 'json' }
import { listedItem } from './itemFixtures'
import { openItemWithPick } from './pickedItemPage'

const FOLD_WORDS = /^\+\d+ more$|more ingredients? and recipes$|Show recipes$|Show$|^More details/

async function openGallery(page: Page, width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/dev/components')
  await expect(page.locator('.component-gallery__specimen').last()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

function specimenCard(page: Page, title: string, variant: 'pane' | 'hover'): Locator {
  return page
    .locator('.component-gallery__specimen')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
    .locator(`.detail-card--${variant}`)
}

function largestCard(page: Page, variant: 'pane' | 'hover'): Locator {
  return specimenCard(page, 'Largest folds of an item', variant)
}

function enchantmentRow(enchantments: Locator, name: string): Locator {
  return enchantments.locator('.ledger-row').filter({ hasText: name })
}

async function pressAt(page: Page, point: { x: number; y: number }): Promise<void> {
  await page.mouse.move(point.x, point.y)
  await page.mouse.down()
  await page.mouse.up()
}

async function centreOf(element: Locator): Promise<{ x: number; y: number }> {
  const box = (await element.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

for (const width of [1440, 375]) {
  test(`opening and closing leaves every fold's control in place at ${width}px`, async ({
    page,
  }) => {
    await openGallery(page, width)
    const { moved, foldCount } = await page
      .locator('.component-gallery')
      .evaluate(async (gallery, foldWords) => {
        const words = new RegExp(foldWords)
        const seen = new Set<Element>()
        const moved: string[] = []
        const closedControls = (): HTMLElement[] =>
          [
            ...gallery.querySelectorAll<HTMLElement>(
              '.component-gallery__figure button[aria-expanded="false"]:not(.component-gallery__scrolled-card button)',
            ),
          ].filter((control) => !seen.has(control) && words.test(control.textContent.trim()))
        async function clickedControlShift(control: HTMLElement): Promise<number> {
          const before = control.getBoundingClientRect().top
          control.click()
          await new Promise(requestAnimationFrame)
          return control.getBoundingClientRect().top - before
        }
        async function openAndClose(control: HTMLElement): Promise<void> {
          seen.add(control)
          const label = `${control.closest('.component-gallery__specimen')!.querySelector('h3')!.textContent}: ${control.textContent}`
          control.scrollIntoView({ block: 'center' })
          const openedBy = await clickedControlShift(control)
          for (const inner of closedControls().filter(
            (candidate) => candidate.closest('figure') === control.closest('figure'),
          ))
            await openAndClose(inner)
          control.scrollIntoView({ block: 'center' })
          const closedBy = await clickedControlShift(control)
          if (Math.abs(openedBy) > 1 || Math.abs(closedBy) > 1)
            moved.push(`${label} opened ${openedBy.toFixed(1)}, closed ${closedBy.toFixed(1)}`)
        }
        for (;;) {
          const [control] = closedControls()
          if (!control) return { moved, foldCount: seen.size }
          await openAndClose(control)
        }
      }, FOLD_WORDS.source)
    expect(foldCount).toBeGreaterThan(20)
    expect(moved).toEqual([])
  })
}

const SCROLLED_CARD_HEIGHT = 240

async function openEveryFoldInShortCards(
  page: Page,
  heightAfterContent = SCROLLED_CARD_HEIGHT,
): Promise<void> {
  await page.addStyleTag({
    content: `.component-gallery__figure :is(.resources-detail-pane-body, .hover-card) {
      height: ${SCROLLED_CARD_HEIGHT}px;
      max-height: none;
      flex: none;
      overflow-y: auto;
    }
    .component-gallery__figure .detail-card::after {
      flex: none;
      height: ${heightAfterContent}px;
      content: '';
    }`,
  })
  await page.locator('.component-gallery').evaluate(async (gallery) => {
    for (;;) {
      const closed = gallery.querySelectorAll<HTMLElement>(
        '.detail-card .fold__control[aria-expanded="false"]',
      )
      if (closed.length === 0) return
      for (const line of closed) if (line.isConnected) line.click()
      await new Promise(requestAnimationFrame)
    }
  })
}

for (const width of [1440, 375])
  test(`the line of every open fold stays at the top of its card until its content ends at ${width}px`, async ({
    page,
  }) => {
    await openGallery(page, width)
    await openEveryFoldInShortCards(page)
    const { places, astray } = await page.locator('.component-gallery').evaluate((gallery) => {
      const places = new Set<string>()
      const astray: string[] = []
      for (const line of gallery.querySelectorAll<HTMLElement>('.detail-card .fold__control')) {
        const fold = line.closest('.fold')!
        const place = [...fold.classList].slice(1).join(' ') || 'makes'
        if (fold.matches('.resources-brief-description')) continue
        places.add(place)
        const scroller = line.closest('.resources-detail-pane-body, .hover-card')!
        const linesAbove = [...gallery.querySelectorAll('.fold__rest')].filter((rest) =>
          rest.contains(line),
        ).length
        const topOf = (element: Element): number =>
          element.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top -
          scroller.clientTop
        const described = `${line.closest('.component-gallery__specimen')!.querySelector('h3')!.textContent} ${place}`
        const stayingTop = linesAbove * 27 + 1
        const contentBottom = (): number => topOf(fold) + fold.getBoundingClientRect().height
        scroller.scrollTop = 0
        scroller.scrollTop = topOf(line) - stayingTop + 20
        const isStillOpenBelow = contentBottom() > stayingTop + 27
        if (isStillOpenBelow && Math.abs(topOf(line) - stayingTop) > 0.5)
          astray.push(`${described}: ${topOf(line).toFixed(1)} instead of ${stayingTop}`)
        scroller.scrollTop += contentBottom() - stayingTop - 10
        if (topOf(line) > stayingTop - 10)
          astray.push(`${described}: ${topOf(line).toFixed(1)} after the end of its content`)
      }
      return { places: [...places].sort(), astray }
    })
    expect(places).toEqual([
      'detail-card__section',
      'detail-stats',
      'makes',
      'resources-craft-total',
      'resources-effect-ledger',
      'resources-item-source-row',
    ])
    expect(astray).toEqual([])
  })

for (const theme of ['dark', 'light'])
  test(`nothing shows through or beside a line that stays, in ${theme}`, async ({ page }) => {
    await page.addInitScript((theme) => localStorage.setItem('theme', theme), theme)
    await openGallery(page)
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await openEveryFoldInShortCards(page)
    const { checkedCount, seenThrough } = await page
      .locator('.component-gallery')
      .evaluate((gallery) => {
        const seenThrough: string[] = []
        let checkedCount = 0
        const isTransparent = (color: string): boolean => /^rgba\(.*, 0\)$/.test(color)
        const lines = gallery.querySelectorAll<HTMLElement>(
          '.detail-card .fold__line--stays .fold__control',
        )
        for (const line of lines) {
          const fold = line.closest('.fold')!
          const scroller = line.closest('.resources-detail-pane-body, .hover-card')!
          const describe = (problem: string): void => {
            seenThrough.push(
              `${line.closest('.component-gallery__specimen')!.querySelector('h3')!.textContent} ${fold.className}: ${problem}`,
            )
          }
          scroller.scrollIntoView({ block: 'center' })
          scroller.scrollTop = 0
          scroller.scrollTop +=
            line.getBoundingClientRect().top - scroller.getBoundingClientRect().top + 15
          const box = line.getBoundingClientRect()
          const linesAbove = [...gallery.querySelectorAll('.fold__rest')].filter((rest) =>
            rest.contains(line),
          ).length
          const stayingTop =
            scroller.getBoundingClientRect().top + scroller.clientTop + linesAbove * 27 + 1
          if (box.top < stayingTop - 0.5) continue
          checkedCount++
          let surface: Element = scroller
          while (isTransparent(getComputedStyle(surface).backgroundColor))
            surface = surface.parentElement!
          const { backgroundColor } = getComputedStyle(surface)
          for (const backdrop of ['.fold__line', '.fold__track']) {
            const color = getComputedStyle(line.closest(backdrop)!, '::before').backgroundColor
            if (color !== backgroundColor) describe(`${color} on ${backgroundColor}`)
          }
          for (const x of [0.5, box.width / 3, box.width / 2, box.width - 0.5])
            for (const y of [0.5, box.height / 2, box.height - 0.5]) {
              const found = document.elementFromPoint(box.left + x, box.top + y)
              if (!found || !line.contains(found))
                describe(`${found?.className} at ${x.toFixed(0)}, ${y}`)
            }
          for (const part of fold.querySelectorAll('.fold__rest *, .ledger-row *')) {
            const { left, right, width } = part.getBoundingClientRect()
            if (width > 0 && (left < box.left - 0.5 || right > box.right + 0.5))
              describe(`${part.className} reaches beside it`)
          }
        }
        return { checkedCount, seenThrough: [...new Set(seenThrough)] }
      })
    expect(checkedCount).toBeGreaterThan(20)
    expect(seenThrough).toEqual([])
  })

test('the line of Cost to craft stays while the last recipe it opened is in view', async ({
  page,
}) => {
  await openGallery(page)
  await openEveryFoldInShortCards(page)
  const tops = await page.locator('.component-gallery').evaluate((gallery) =>
    [...gallery.querySelectorAll('.resources-craft-cost')].flatMap((cost) => {
      const line = cost.querySelector('.fold__control')
      if (!line) return []
      const scroller = cost.closest('.resources-detail-pane-body, .hover-card')!
      const cardTop = (): number => scroller.getBoundingClientRect().top + scroller.clientTop
      const lastPick = [...cost.querySelectorAll('.resources-craft-pick')].at(-1)!
      scroller.scrollTop += lastPick.getBoundingClientRect().bottom - cardTop() - 60
      return [Math.round(line.getBoundingClientRect().top - cardTop())]
    }),
  )
  expect(tops.length).toBeGreaterThan(5)
  expect(new Set(tops)).toEqual(new Set([1]))
})

test('the gallery shows a line at the top of a scrolled card for its longest lists', async ({
  page,
}) => {
  await openGallery(page)
  const cards = page.locator('.component-gallery__scrolled-card > .hover-card')
  await expect(cards).toHaveCount(3)
  for (const card of await cards.all())
    await expect
      .poll(async () => {
        const line = (await card.locator('.fold__line--stays .fold__control').boundingBox())!
        return Math.round(line.y - (await card.boundingBox())!.y)
      })
      .toBe(2)
})

function visiblyDifferingPixels(page: Page, before: Buffer, after: Buffer): Promise<number> {
  return page.evaluate(
    async (pictures) => {
      const [first, second] = await Promise.all(
        pictures.map(async (source) => {
          const picture = new Image()
          picture.src = `data:image/png;base64,${source}`
          await picture.decode()
          const canvas = document.createElement('canvas')
          canvas.width = picture.width
          canvas.height = picture.height
          const context = canvas.getContext('2d')!
          context.drawImage(picture, 0, 0)
          return context.getImageData(0, 0, picture.width, picture.height).data
        }),
      )
      if (first.length !== second.length) return Infinity
      return first.filter((level, index) => Math.abs(level - second[index]) > 8).length
    },
    [before.toString('base64'), after.toString('base64')],
  )
}

const BROWSER_ZOOMS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.8, 2.2, 3]
const CARD_POSITIONS = Array.from({ length: 10 }, (_, index) => index / 10 + 0.03)

const COPIES_VIEWPORT = { width: 1280, height: 370 }

const WORDS_UNLIKE_THE_RED_LIST = '.fold__action { color: black !important }'

interface StayingEdge {
  place: string
  left: number
  right: number
  top: number
  bottom: number
}

async function drawScrolledCopies(page: Page): Promise<StayingEdge[]> {
  await page.addStyleTag({
    content: `.copies {
      --detail-surface-bleed: 8px;
      position: fixed;
      inset: 0;
      z-index: 1000;
      background: white;
    }
    .copies > * {
      position: absolute !important;
      width: 120px !important;
      height: 80px !important;
      max-height: none !important;
    }
    .copies :is(li, .ledger-row, .resources-hover-row) {
      background: red !important;
      color: red !important;
    }
    ${WORDS_UNLIKE_THE_RED_LIST}`,
  })
  const listCard = page
    .locator('.component-gallery__specimen')
    .filter({ has: page.getByRole('heading', { name: 'The largest set', exact: true }) })
    .locator('.hover-card')
  const tableCard = page
    .locator('.component-gallery__specimen')
    .filter({
      has: page.getByRole('heading', { name: 'Enchantments in a scrolled card', exact: true }),
    })
    .locator('.hover-card')
  const nested = specimenCard(page, 'Recipe outputs and costs', 'hover')
  const pane = specimenCard(page, 'Recipe outputs and costs', 'pane')
  await nested.locator('[data-section-key="recipes"] > .fold__line .fold__control').click()
  for (const card of [nested, pane])
    await card
      .locator('.resources-recipe-row__makes .fold__control[aria-expanded="false"]')
      .last()
      .click()
  const originals = {
    list: await listCard.elementHandle(),
    table: await tableCard.elementHandle(),
    nested: await nested
      .locator('xpath=ancestor::*[contains(@class,"hover-card ")]')
      .elementHandle(),
    pane: await pane.locator('xpath=ancestor::*[@class="resources-detail-pane"]').elementHandle(),
  }
  return page.evaluate(
    ({ originals, positions }) => {
      const copies = document.body.appendChild(document.createElement('div'))
      copies.className = 'copies'
      return Object.entries(originals).flatMap(([kind, original], row) =>
        positions.flatMap((position, column) => {
          const copy = copies.appendChild(original!.cloneNode(true) as HTMLElement)
          copy.style.left = `${5 + column * 126}px`
          copy.style.top = `${10 + row * 90 + position}px`
          if (kind === 'pane')
            copy.insertAdjacentHTML('afterbegin', '<div class="resources-detail-pane-bar"></div>')
          const scroller = copy.querySelector('.resources-detail-pane-body') ?? copy
          const lines = [...scroller.querySelectorAll('.fold__line--stays .fold__control')]
          const line = lines.at(-1)!
          const linesAround = lines.filter(
            (other) => other === line || other.closest('.fold')!.contains(line),
          )
          scroller.scrollTop +=
            line.getBoundingClientRect().top -
            scroller.getBoundingClientRect().top -
            (linesAround.length - 1) * 27 +
            12
          return linesAround.map((line) => {
            const box = line.getBoundingClientRect()
            return {
              place: `${kind} at ${position}`,
              left: box.left + 2,
              right: box.right - 2,
              top: Math.max(scroller.getBoundingClientRect().top - 1, box.top - 3),
              bottom: box.top + 5,
            }
          })
        }),
      )
    },
    { originals, positions: CARD_POSITIONS },
  )
}

async function placesSeenThrough(
  devTools: CDPSession,
  page: Page,
  viewport: { width: number; height: number },
  deviceScaleFactor: number,
  edges: readonly StayingEdge[],
): Promise<string[]> {
  await devTools.send('Emulation.setDeviceMetricsOverride', {
    ...viewport,
    deviceScaleFactor,
    mobile: false,
  })
  await page.evaluate(
    () => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))),
  )
  const { data } = await devTools.send('Page.captureScreenshot', { format: 'png' })
  return page.evaluate(
    async ({ data, edges, viewportWidth }) => {
      const picture = new Image()
      picture.src = `data:image/png;base64,${data}`
      await picture.decode()
      const canvas = document.createElement('canvas')
      canvas.width = picture.width
      canvas.height = picture.height
      const context = canvas.getContext('2d', { willReadFrequently: true })!
      context.drawImage(picture, 0, 0)
      const scale = picture.width / viewportWidth
      return edges
        .filter(({ left, right, top, bottom }) => {
          const x = Math.floor(left * scale)
          const y = Math.floor(top * scale)
          const pixels = context.getImageData(
            x,
            y,
            Math.ceil(right * scale) - x,
            Math.ceil(bottom * scale) - y,
          ).data
          for (let red = 0; red < pixels.length; red += 4)
            if (pixels[red] - pixels[red + 1] > 20 && pixels[red] - pixels[red + 2] > 20)
              return true
          return false
        })
        .map(({ place }) => place)
    },
    { data, edges, viewportWidth: viewport.width },
  )
}

for (const deviceScale of [1, 2])
  test(`nothing shows above a line that stays, at any browser zoom and wherever its card sits, on a ${deviceScale}x screen`, async ({
    page,
  }) => {
    await openGallery(page, COPIES_VIEWPORT.width)
    const edges = await drawScrolledCopies(page)
    expect(edges).toHaveLength(5 * CARD_POSITIONS.length)
    const devTools = await page.context().newCDPSession(page)
    const seenThrough: string[] = []
    for (const zoom of BROWSER_ZOOMS)
      for (const place of await placesSeenThrough(
        devTools,
        page,
        COPIES_VIEWPORT,
        deviceScale * zoom,
        edges,
      ))
        seenThrough.push(`${zoom * 100}%: ${place}`)
    expect(seenThrough).toEqual([])
  })

test('nothing shows above the line of the scrolled cards of the gallery, where they stand', async ({
  page,
}) => {
  await openGallery(page)
  await page.addStyleTag({
    content: `.component-gallery__scrolled-card :is(li, .ledger-row) {
      background: red !important;
      color: red !important;
    }
    ${WORDS_UNLIKE_THE_RED_LIST}`,
  })
  const devTools = await page.context().newCDPSession(page)
  const cards = page.locator('.component-gallery__scrolled-card > .hover-card')
  const seenThrough: string[] = []
  for (const card of [cards.first(), cards.last()]) {
    await card.evaluate((card) => card.scrollIntoView({ block: 'center' }))
    for (const position of [0.03, 0.33, 0.63]) {
      const edge = await card.evaluate((card, position) => {
        card.style.marginTop = `${position}px`
        const { left, right, top } = card.getBoundingClientRect()
        return {
          place: `${card.textContent.slice(0, 12)} at ${position}`,
          left: left + 20,
          right: right - 20,
          top: top - 1,
          bottom: top + 7,
        }
      }, position)
      for (const zoom of [0.5, 0.75, 1.5, 1.75])
        for (const place of await placesSeenThrough(
          devTools,
          page,
          { width: 1440, height: 900 },
          zoom,
          [edge],
        ))
          seenThrough.push(`${zoom * 100}%: ${place}`)
    }
  }
  expect(seenThrough).toEqual([])
})

for (const theme of ['dark', 'light'])
  for (const { place, specimen, opensFirst, folds } of [
    {
      place: 'stats, enchantments and Total',
      specimen: 'Largest folds of an item',
      opensFirst: null,
      folds: ['.detail-stats >', '.resources-effect-ledger', '.resources-craft-total >'],
    },
    {
      place: 'sources',
      specimen: 'Largest folds of an item',
      opensFirst: 'sources',
      folds: ['.resources-item-source-row >', '[data-section-key="sources"] >'],
    },
    {
      place: 'items and recipes',
      specimen: 'Recipe outputs and costs',
      opensFirst: 'recipes',
      folds: ['[data-section-key="items"] >', '.resources-recipe-row__makes'],
    },
  ])
    test(`opening a fold of a card’s ${place} changes nothing above its line, in ${theme}`, async ({
      page,
    }) => {
      await page.addInitScript((theme) => localStorage.setItem('theme', theme), theme)
      await openGallery(page)
      const card = specimenCard(page, specimen, 'hover')
      if (opensFirst !== null)
        await card
          .locator(`[data-section-key="${opensFirst}"] > .fold__line .fold__control`)
          .click()
      for (const fold of folds) {
        const line = card.locator(`${fold} .fold__line .fold__control`).first()
        await line.evaluate((line) => line.scrollIntoView({ block: 'center' }))
        const isOpen = (await line.getAttribute('aria-expanded')) === 'true'
        const pictureAbove = async (): Promise<Buffer> => {
          await line.evaluate((line) => (line as HTMLElement).blur())
          const { x, y, width } = (await line.boundingBox())!
          return page.screenshot({
            clip: { x: x - 4, y: Math.round(y) - 36, width: width + 8, height: 40 },
          })
        }
        const before = await pictureAbove()
        await line.dispatchEvent('click')
        await expect(line).toHaveAttribute('aria-expanded', String(!isOpen))
        const after = await pictureAbove()
        expect(await visiblyDifferingPixels(page, before, after), fold).toBe(0)
      }
    })

for (const width of [1440, 375])
  test(`the lines of a source and of the Total stay in the detail pane at ${width}px`, async ({
    page,
  }) => {
    const [tierTwo, tierThree] = capturedChime.crafting_slots
    await page.setViewportSize({ width, height: 900 })
    const detail = await openItemWithPick(page, {
      item: capturedChime,
      slotSortOrder: tierTwo.sort_order,
      choiceName: capturedTierTwo.options[0].name,
      choiceListFor: ({ searchParams }) =>
        ({
          [tierTwo.option_set.slug]: capturedTierTwo,
          [tierThree.option_set.slug]: capturedTierThree,
        })[searchParams.get('option_set') ?? ''],
    })
    await detail.locator(`[data-row-key="socket-${tierThree.sort_order}"]`).press('Enter')
    await page
      .locator('.resources-socket-choice')
      .filter({ has: page.getByText(capturedTierThree.options[0].name, { exact: true }) })
      .press('Enter')
    await page.setViewportSize({ width, height: 360 })
    const pane = page.locator('.resources-detail-pane-body')
    const lineOf = (fold: string): Locator => pane.locator(`${fold} > .fold__line .fold__control`)
    const folds = ['.resources-item-source-row', '.resources-craft-total']
    for (const fold of folds) await lineOf(fold).click()
    for (const fold of folds.reverse()) {
      const line = lineOf(fold)
      const distanceFromPaneTop = async (): Promise<number> =>
        (await line.boundingBox())!.y - (await pane.boundingBox())!.y
      await pane.evaluate((pane) => pane.scrollTo(0, 0))
      const distance = await distanceFromPaneTop()
      await pane.evaluate((pane, distance) => (pane.scrollTop += distance), distance + 20)
      expect(Math.abs((await distanceFromPaneTop()) - 2), fold).toBeLessThanOrEqual(0.5)
      await line.click()
      await expect(line).toHaveAttribute('aria-expanded', 'false')
      await expect(line).toBeInViewport({ ratio: 0.95 })
    }
  })

for (const { after, heightAfterContent, tolerance } of [
  { after: 'a card’s height of content', heightAfterContent: SCROLLED_CARD_HEIGHT, tolerance: 1 },
  { after: 'nothing', heightAfterContent: 0, tolerance: SCROLLED_CARD_HEIGHT },
])
  test(`closing a line that stays keeps it under the pointer, or in view, with ${after} after the list`, async ({
    page,
  }) => {
    await openGallery(page)
    await openEveryFoldInShortCards(page, heightAfterContent)
    const { closedCount, lost } = await page
      .locator('.component-gallery')
      .evaluate(async (gallery, tolerance) => {
        const lost: string[] = []
        let closedCount = 0
        const lines = [
          ...gallery.querySelectorAll<HTMLElement>(
            '.detail-card .fold__line--stays .fold__control',
          ),
        ]
        for (const line of lines.reverse()) {
          const fold = line.closest('.fold')!
          const scroller = line.closest('.resources-detail-pane-body, .hover-card')!
          const linesAbove = [...gallery.querySelectorAll('.fold__rest')].filter((rest) =>
            rest.contains(line),
          ).length
          const topInCard = (): number =>
            line.getBoundingClientRect().top -
            scroller.getBoundingClientRect().top -
            scroller.clientTop
          scroller.scrollTop = 0
          scroller.scrollTop = topInCard() - linesAbove * 27 + 10
          const before = topInCard()
          line.click()
          await new Promise(requestAnimationFrame)
          closedCount++
          const after = topInCard()
          if (
            line.getAttribute('aria-expanded') !== 'false' ||
            after < -0.5 ||
            after + line.offsetHeight > scroller.clientHeight + 0.5 ||
            Math.abs(after - before) > tolerance
          )
            lost.push(
              `${line.closest('.component-gallery__specimen')!.querySelector('h3')!.textContent} ${fold.className}: ${before.toFixed(1)} to ${after.toFixed(1)}`,
            )
          line.click()
          await new Promise(requestAnimationFrame)
        }
        return { closedCount, lost }
      }, tolerance)
    expect(closedCount).toBeGreaterThan(20)
    expect(lost).toEqual([])
  })

function hiddenPartsOfFocusRing(): string[] {
  const focused = document.activeElement!
  const scroller = focused.closest('.resources-detail-pane-body, .hover-card')
  if (!scroller) return []
  if (!focused.matches(':focus-visible')) return [`${focused.className}: no ring`]
  const parent = focused.parentElement!
  const owner = parent.matches('.focus-ring-proxy--container') ? parent : focused
  const box = owner.getBoundingClientRect()
  const style = getComputedStyle(owner)
  const ring = getComputedStyle(owner, '::after')
  const reach = (side: 'Top' | 'Bottom'): number =>
    ring.content === 'none'
      ? Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth)
      : -Number.parseFloat(style[`border${side}Width`]) -
        Number.parseFloat(side === 'Top' ? ring.top : ring.bottom)
  const top = box.top - reach('Top')
  const bottom = box.bottom + reach('Bottom')
  const visibleTop = scroller.getBoundingClientRect().top + scroller.clientTop
  const visibleBottom = visibleTop + scroller.clientHeight
  const hidden = [
    { amount: visibleTop - top, where: 'above the card' },
    { amount: bottom - visibleBottom, where: 'below the card' },
    ...[...scroller.querySelectorAll('.fold__line--stays .fold__control')]
      .filter((line) => line !== focused)
      .map((line) => {
        const { top: lineTop, bottom: lineBottom } = line.getBoundingClientRect()
        const slide = lineTop - line.closest('.fold__line')!.getBoundingClientRect().top
        const uncovered = Math.max(0, 5 - slide)
        return {
          amount: Math.min(bottom, lineBottom - uncovered) - Math.max(top, lineTop + uncovered),
          where: 'under a line',
        }
      }),
  ]
  return hidden
    .filter(({ amount }) => amount > 0.5)
    .map(
      ({ amount, where }) =>
        `${focused.className} ${focused.textContent.trim().slice(0, 30)}: ${amount.toFixed(1)}px ${where}`,
    )
}

test('no line hides any part of the ring of what takes focus in a card', async ({ page }) => {
  await openGallery(page)
  await openEveryFoldInShortCards(page)
  await page.keyboard.press('Tab')
  const { stopCount, hidden } = await page
    .locator('.component-gallery')
    .evaluate((gallery, hiddenPartsSource) => {
      const hiddenParts = new Function(
        `return (${hiddenPartsSource})()`,
      ) as typeof hiddenPartsOfFocusRing
      const hidden = new Set<string>()
      let stopCount = 0
      for (const card of gallery.querySelectorAll(
        '.detail-card:has(.fold__line--stays .fold__control)',
      )) {
        const stops = [
          ...card.querySelectorAll<HTMLElement>(
            '.fold :is(a, button, [tabindex]):not([inert], [inert] *)',
          ),
        ]
        for (const stop of [...stops, ...stops.reverse()]) {
          stop.focus()
          if (document.activeElement !== stop) continue
          stopCount++
          for (const problem of hiddenParts())
            hidden.add(
              `${card.closest('.component-gallery__specimen')!.querySelector('h3')!.textContent}: ${problem}`,
            )
        }
      }
      return { stopCount, hidden: [...hidden] }
    }, hiddenPartsOfFocusRing.toString())
  expect(stopCount).toBeGreaterThan(200)
  expect(hidden).toEqual([])
})

test('what takes focus right above or below a line shows its whole ring there, in every fold that holds one', async ({
  page,
}) => {
  await openGallery(page)
  await page.keyboard.press('Tab')
  const largest = largestCard(page, 'hover')
  const crafting = specimenCard(page, 'Recipe outputs and costs', 'hover')
  const lines = {
    enchantments: largest.locator('.resources-effect-ledger .fold__control').first(),
    sources: largest.locator('[data-section-key="sources"] > .fold__line .fold__control'),
    source: largest.locator('.resources-item-source-row > .fold__line .fold__control'),
    total: largest.locator('.resources-craft-total > .fold__line .fold__control'),
    items: crafting.locator('[data-section-key="items"] > .fold__line .fold__control'),
  }
  const touching: string[] = []
  for (const [fold, line] of Object.entries(lines)) {
    await line.dispatchEvent('click')
    await line.evaluate((line) => line.scrollIntoView({ block: 'center' }))
    for (const side of ['above', 'below']) {
      const isTouching = await line.evaluate((line, side) => {
        const { top, bottom } = line.getBoundingClientRect()
        const stop = [
          ...line
            .closest('.fold')!
            .querySelectorAll<HTMLElement>('a, button, [role="button"], .ledger-row'),
        ].find((stop) => {
          if (stop === line) return false
          stop.focus()
          const box = stop.getBoundingClientRect()
          const ring = getComputedStyle(stop, '::after')
          const ringTop = box.top + Number.parseFloat(ring.top)
          const ringBottom = box.bottom - Number.parseFloat(ring.bottom)
          return side === 'above'
            ? box.top < top && ringBottom > top
            : box.bottom > bottom && ringTop < bottom
        })
        return stop !== undefined
      }, side)
      if (!isTouching) continue
      touching.push(`${fold} ${side}`)
      const { x, y, width } = (await line.boundingBox())!
      const clip = { x: x - 4, y: y - 12, width: width + 8, height: 50 }
      const ring = await page.screenshot({ clip })
      const withoutBackdrop = await page.addStyleTag({
        content: '.fold__line::before, .fold__track::before { background: transparent !important }',
      })
      const wholeRing = await page.screenshot({ clip })
      await withoutBackdrop.evaluate((style) => (style as HTMLElement).remove())
      expect.soft(await visiblyDifferingPixels(page, ring, wholeRing), `${fold} ${side}`).toBe(0)
    }
  }
  expect(touching).toEqual([
    'enchantments above',
    'enchantments below',
    'total above',
    'total below',
    'items below',
  ])
})

async function expectWholeRingAfter(page: Page, key: string, focused: Locator): Promise<void> {
  await page.keyboard.press(key)
  await expect(focused).toBeFocused()
  expect(await page.evaluate(hiddenPartsOfFocusRing), key).toEqual([])
}

test('Tab walks an open list, and Enter closes it from a line that stays, without losing the focus behind it', async ({
  page,
}) => {
  await openGallery(page)
  await openEveryFoldInShortCards(page)
  const items = specimenCard(page, 'Recipe outputs and costs', 'hover').locator(
    '[data-section-key="items"]',
  )
  const itemNames = items.locator('.resources-source-item-row .resources-hover-anchor')
  const line = items.locator(':scope > .fold__line .fold__control')
  await itemNames.nth(4).focus()
  await expectWholeRingAfter(page, 'Tab', line)
  for (const row of [5, 6, 7]) await expectWholeRingAfter(page, 'Tab', itemNames.nth(row))
  for (const row of [6, 5]) await expectWholeRingAfter(page, 'Shift+Tab', itemNames.nth(row))
  await expectWholeRingAfter(page, 'Shift+Tab', line)
  const card = items.locator('xpath=ancestor::*[contains(@class,"hover-card ")]')
  const distanceFromCardTop = async (): Promise<number> =>
    (await line.boundingBox())!.y - (await card.boundingBox())!.y
  const distance = await distanceFromCardTop()
  await card.evaluate((card, distance) => (card.scrollTop += distance), distance + 20)
  await expect.poll(async () => Math.abs((await distanceFromCardTop()) - 2)).toBeLessThan(0.5)
  await expect(line).toBeFocused()
  const stayingDistance = await distanceFromCardTop()
  await expectWholeRingAfter(page, 'Enter', line)
  await expect(line).toHaveAttribute('aria-expanded', 'false')
  expect(Math.abs((await distanceFromCardTop()) - stayingDistance)).toBeLessThanOrEqual(1)
})

test('the arrow keys walk an open table without losing the focus behind its line', async ({
  page,
}) => {
  await openGallery(page)
  await openEveryFoldInShortCards(page)
  const enchantments = largestCard(page, 'hover').locator('.resources-effect-ledger').first()
  const rows = enchantments.locator('.ledger-row')
  await rows.nth(3).focus()
  for (const row of [4, 5, 6]) await expectWholeRingAfter(page, 'ArrowDown', rows.nth(row))
  await expectWholeRingAfter(page, 'End', rows.last())
  for (const row of [2, 3]) await expectWholeRingAfter(page, 'ArrowUp', rows.nth(-row))
  await expectWholeRingAfter(page, 'Home', rows.first())
})

test('a list that opens over a fold leaves no room for the fold’s line', async ({ page }) => {
  await openGallery(page)
  const pane = specimenCard(page, 'Several recipes on every pick', 'pane')
  await pane.locator('.resources-craft-total > .fold__line .fold__control').click()
  await pane.locator('.resources-recipe-button').first().press('Enter')
  const recipe = page.locator('.resources-recipe-option:focus-visible')
  await expect(recipe).toHaveCSS('scroll-margin-top', '6px')
})

async function pinOpenItemCard(page: Page): Promise<Locator> {
  const card = page.locator('.hover-card[data-kind="item"]:not(.hover-card--preview)')
  await expect(card).toBeVisible()
  await page.keyboard.press('Alt')
  await expect(card).toHaveClass(/hover-card--pinned/)
  return card
}

async function pinLargestCard(page: Page, placement: 'below' | 'above'): Promise<Locator> {
  const row = specimenCard(page, 'Recipe outputs and costs', 'pane').getByRole('button', {
    name: /^Gallery Keeper’s Blade/,
  })
  await row.evaluate((element, viewportTop) => {
    element.closest('.app-content')!.scrollTop += element.getBoundingClientRect().top - viewportTop
  }, { below: 60, above: 830 }[placement])
  await row.hover()
  const card = await pinOpenItemCard(page)
  const rowBox = (await row.boundingBox())!
  const cardBox = (await card.boundingBox())!
  if (placement === 'below') expect(cardBox.y).toBeGreaterThan(rowBox.y + rowBox.height)
  if (placement === 'above') expect(cardBox.y + cardBox.height).toBeLessThan(rowBox.y)
  return card
}

async function pinCardBesideListRow(page: Page): Promise<Locator> {
  await page.route('**/v1/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/v1/items')
      await route.fulfill({
        json: { total: 1, limit: 200, offset: 0, items: [listedItem(capturedChime)] },
      })
    else if (pathname === `/v1/items/${capturedChime.slug}`)
      await route.fulfill({ json: capturedChime })
    else await route.fallback()
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/resources/items')
  const row = page.getByRole('row').filter({ hasText: capturedChime.name })
  await expect(row).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.getByRole('columnheader').first().focus()
  await page.keyboard.press('Tab')
  await expect(row).toBeFocused()
  const card = await pinOpenItemCard(page)
  const name = (await row.locator('.ledger-cell--primary').boundingBox())!
  expect((await card.boundingBox())!.x).toBeGreaterThan(name.x + name.width)
  return card
}

for (const placement of ['below', 'above', 'beside'] as const)
  test(`a second click without moving undoes the first on a card pinned ${placement} its row`, async ({
    page,
  }) => {
    if (placement !== 'beside') await openGallery(page)
    const card = await (placement === 'beside'
      ? pinCardBesideListRow(page)
      : pinLargestCard(page, placement))
    const controls = card.locator('button[aria-expanded]').filter({ hasText: FOLD_WORDS })
    expect(await controls.count()).toBeGreaterThanOrEqual(3)
    for (const control of await controls.elementHandles()) {
      await control.scrollIntoViewIfNeeded()
      const { x, y, width, height } = (await control.boundingBox())!
      const words = await control.textContent()
      for (const isExpanded of ['true', 'false']) {
        await pressAt(page, { x: x + width / 2, y: y + height / 2 })
        expect(await control.getAttribute('aria-expanded'), words ?? '').toBe(isExpanded)
        expect(Math.abs((await control.boundingBox())!.y - y), words ?? '').toBeLessThanOrEqual(1)
        await expect(card).toHaveClass(/hover-card--pinned/)
      }
    }
  })

test('two clicks on a line that stays in a pinned card close and open its list in one place', async ({
  page,
}) => {
  await openGallery(page)
  const card = await pinLargestCard(page, 'below')
  const enchantments = card.locator('.resources-effect-ledger').first()
  const line = enchantments.locator('.fold__control')
  const rows = enchantments.locator('.ledger-row')
  const sources = card.locator('[data-section-key="sources"]')
  await sources.locator(':scope > .fold__line .fold__control').click()
  await sources.locator('.resources-item-source-row > .fold__line .fold__control').click()
  await line.click()
  await expect(rows).toHaveCount(13)
  const cardTop = (await card.boundingBox())!.y + 2
  const lineTop = async (): Promise<number> => (await line.boundingBox())!.y
  await page.mouse.wheel(0, (await lineTop()) - cardTop + 60)
  await expect.poll(async () => Math.abs((await lineTop()) - cardTop)).toBeLessThanOrEqual(0.5)
  const point = await centreOf(line)
  for (const rowCount of [5, 13]) {
    await pressAt(page, point)
    await expect(rows).toHaveCount(rowCount)
    expect(Math.abs((await lineTop()) - cardTop)).toBeLessThanOrEqual(1)
    await expect(card).toHaveClass(/hover-card--pinned/)
  }
})

function hoverTint(page: Page): Promise<string> {
  return page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.background = 'var(--surface-hover)'
    const { backgroundColor } = getComputedStyle(probe)
    probe.remove()
    return backgroundColor
  })
}

async function tintedParts(card: Locator): Promise<string[]> {
  return card.evaluate(
    (card, tint) =>
      [card, ...card.querySelectorAll('*')]
        .filter((part) =>
          [undefined, '::before'].some(
            (layer) => getComputedStyle(part, layer).backgroundColor === tint,
          ),
        )
        .map((part) => part.textContent.trim()),
    await hoverTint(card.page()),
  )
}

test('the line of a fold has the tint and the hand, closed and open', async ({ page }) => {
  await openGallery(page)
  const card = largestCard(page, 'hover')
  for (const line of [
    card.locator('.detail-stats > .fold__line .fold__control'),
    card.locator('.resources-effect-ledger .fold__control'),
    card.locator('[data-section-key="sources"] > .fold__line .fold__control'),
  ])
    for (const words of [await line.innerText(), 'Show less']) {
      await line.hover()
      await expect.poll(() => tintedParts(card)).toEqual([words])
      await expect(line).toHaveCSS('cursor', 'pointer')
      if (words !== 'Show less') await line.click()
    }
})

test('nothing on a fold but its line has a tint, and only what acts has the hand', async ({
  page,
}) => {
  await openGallery(page)
  const card = largestCard(page, 'hover')
  const enchantments = card.locator('.resources-effect-ledger').first()
  const sources = card.locator('[data-section-key="sources"]')
  const row = enchantmentRow(enchantments, 'Doublestrike')
  const stats = card.locator('.detail-stats')
  await enchantments.locator('.fold__control').click()
  await sources.locator(':scope > .fold__line .fold__control').click()
  for (const { place, cursor } of [
    { place: stats.getByText('Crit range'), cursor: 'auto' },
    { place: row.locator('.resources-effect-type'), cursor: 'default' },
    { place: sources.getByText('Obtained from'), cursor: 'auto' },
    { place: row.getByText('Doublestrike'), cursor: 'pointer' },
    { place: enchantments.locator('.resources-note-marker'), cursor: 'pointer' },
    { place: sources.getByText('Level 28 / 32'), cursor: 'pointer' },
  ]) {
    await place.hover()
    await expect.poll(() => tintedParts(card), String(place)).toEqual([])
    await expect(place).toHaveCSS('cursor', cursor)
  }
})

test('an item in a list has the hand, the full underline and its tooltip on its name alone', async ({
  page,
}) => {
  await openGallery(page)
  const card = specimenCard(page, 'Vendor accepted items', 'hover')
  const row = card
    .locator('.resources-source-item-row')
    .filter({ has: page.locator('.cost-line-list') })
    .filter({ has: page.locator('.resources-source-item-details') })
    .first()
  const name = row.getByRole('button', { name: 'Gallery Vendor And Crafted', exact: true })
  const tooltip = page.locator('.hover-card[data-kind="item"]')
  const isUnderlineFull = (): Promise<boolean> =>
    name.evaluate((name) => {
      const { color, textDecorationColor } = getComputedStyle(name)
      return textDecorationColor === color
    })
  await name.scrollIntoViewIfNeeded()
  const rowBox = (await row.boundingBox())!
  const nameBox = (await name.boundingBox())!
  for (const place of [
    { x: nameBox.width + 20, y: nameBox.y - rowBox.y + nameBox.height / 2 },
    { x: rowBox.width / 2, y: rowBox.height + 2 },
    ...(await Promise.all(
      [
        row.locator(':scope > span').nth(1),
        row.locator('.resources-source-item-details'),
        row.locator('.cost-line__name').first(),
      ].map(async (part) => {
        const { x, y } = await centreOf(part)
        return { x: x - rowBox.x, y: y - rowBox.y }
      }),
    )),
  ]) {
    await page.mouse.move(rowBox.x + place.x, rowBox.y + place.y)
    const cursor = await page.evaluate(
      ({ x, y }) => getComputedStyle(document.elementFromPoint(x, y)!).cursor,
      { x: rowBox.x + place.x, y: rowBox.y + place.y },
    )
    expect(cursor, JSON.stringify(place)).toBe('auto')
    expect(await isUnderlineFull(), JSON.stringify(place)).toBe(false)
    expect(await tintedParts(card), JSON.stringify(place)).toEqual([])
  }
  await expect(tooltip).toHaveCount(0)
  await name.hover()
  await expect(name).toHaveCSS('cursor', 'pointer')
  expect(await isUnderlineFull()).toBe(true)
  await expect(tooltip).toBeVisible()
  expect(await tintedParts(card)).toEqual([])
  expect(Math.abs((await tooltip.boundingBox())!.x - nameBox.x)).toBeLessThanOrEqual(1)
})

test('everything drawn on a slot row or on something that acts keeps its pointer, and nothing else has a hand', async ({
  page,
}) => {
  await openGallery(page)
  const { slotRowCursors, differing, strayHands } = await page
    .locator('.component-gallery')
    .evaluate((gallery) => {
      const actsOnClick =
        'a, button, input, select, textarea, label, [data-tip], [data-toggles-card]'
      const cursorOf = (element: Element): string => getComputedStyle(element).cursor
      const slotRows = [...gallery.querySelectorAll('.ledger-row')].filter((row) =>
        row.querySelector('.augment-slot-symbol, .resources-slot-mark'),
      )
      const isSlotRow = new Set<Element>(slotRows)
      const differing = new Set<string>()
      for (const element of gallery.querySelectorAll('*')) {
        const surface = element.parentElement!.closest(`${actsOnClick}, .ledger-row`)
        if (!surface || element.matches(actsOnClick)) continue
        if (!isSlotRow.has(surface) && cursorOf(surface) !== 'pointer') continue
        if (cursorOf(element) !== cursorOf(surface))
          differing.add(
            `${cursorOf(element)} on ${cursorOf(surface)}: ${element.outerHTML.slice(0, 80)}`,
          )
      }
      return {
        slotRowCursors: [...new Set(slotRows.map(cursorOf))].sort(),
        differing: [...differing],
        strayHands: [...gallery.querySelectorAll('*')]
          .filter(
            (element) =>
              cursorOf(element) === 'pointer' &&
              !element.closest(
                `${actsOnClick}, .ledger-row--actionable, .ledger-row--collapsible, .ledger-header-cell`,
              ),
          )
          .map((element) => element.outerHTML.slice(0, 80)),
      }
    })
  expect(slotRowCursors).toEqual(['default', 'pointer'])
  expect(differing).toEqual([])
  expect(strayHands).toEqual([])
})

test('an augment symbol has the hand where its row opens a list, and the arrow elsewhere', async ({
  page,
}) => {
  await openGallery(page)
  async function expectSymbolCursors(card: Locator, cursor: 'default' | 'pointer'): Promise<void> {
    const symbols = card.locator('.augment-slot-symbol > span')
    await expect(symbols).not.toHaveCount(0)
    for (const symbol of await symbols.all()) {
      await symbol.hover()
      await expect(symbol).toHaveCSS('cursor', cursor)
    }
  }
  await expectSymbolCursors(specimenCard(page, 'Augment notes', 'hover'), 'default')
  await expectSymbolCursors(specimenCard(page, 'Augment notes', 'pane'), 'pointer')
  const augmentCard = page.locator('.hover-card[data-kind="augment"]')
  await expect(augmentCard).toBeVisible()
  await page.keyboard.press('Alt')
  await expect(augmentCard).toHaveClass(/hover-card--pinned/)
  await expectSymbolCursors(augmentCard, 'default')
})

async function dragBetween(page: Page, from: Locator, to: Locator): Promise<void> {
  await from.scrollIntoViewIfNeeded()
  const start = await centreOf(from)
  const end = await centreOf(to)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 2 })
  await page.mouse.up()
}

async function hoveredEnchantmentName(page: Page): Promise<{
  name: Locator
  besideName: Locator
  tooltip: Locator
  expectOnlyTooltip: (isOpen: boolean) => Promise<void>
}> {
  await openGallery(page)
  const card = await pinLargestCard(page, 'below')
  const enchantments = card.locator('.resources-effect-ledger').first()
  const row = enchantmentRow(enchantments, 'Flame Strike')
  const name = row.getByText('Flame Strike')
  const besideName = row.locator('.resources-bonus-empty').first()
  const tooltip = page.locator('.hover-card[data-kind="enchantment"]')
  const expectOnlyTooltip = async (isOpen: boolean): Promise<void> => {
    await expect(tooltip).toHaveCount(isOpen ? 1 : 0)
    await expect(enchantments.locator('.ledger-row')).toHaveCount(5)
    await expect(card).toHaveClass(/hover-card--pinned/)
  }
  await besideName.hover()
  await name.hover()
  await expectOnlyTooltip(true)
  return { name, besideName, tooltip, expectOnlyTooltip }
}

test('a click on a name closes and opens the tooltip under it, and moves nothing else', async ({
  page,
}) => {
  const { name, tooltip, expectOnlyTooltip } = await hoveredEnchantmentName(page)
  const nameBox = (await name.boundingBox())!
  const tooltipBox = (await tooltip.boundingBox())!
  expect(Math.abs(tooltipBox.x - nameBox.x)).toBeLessThanOrEqual(1)
  expect(tooltipBox.y).toBeGreaterThan(nameBox.y + nameBox.height)
  const point = await centreOf(name)
  for (const isOpen of [false, true]) {
    await pressAt(page, point)
    await expectOnlyTooltip(isOpen)
  }
  await name.dblclick()
  await expectOnlyTooltip(true)
})

test('a tooltip a click has closed comes back with the mouse, and a press taken back opens none', async ({
  page,
}) => {
  const { name, besideName, expectOnlyTooltip } = await hoveredEnchantmentName(page)
  const point = await centreOf(name)
  await pressAt(page, point)
  await expectOnlyTooltip(false)
  await besideName.hover()
  await expectOnlyTooltip(false)
  await name.hover()
  await expectOnlyTooltip(true)
  await dragBetween(page, name, besideName)
  await expectOnlyTooltip(false)
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true })

  test('a tap opens and closes the tooltip of a name, and does nothing beside it', async ({
    page,
  }) => {
    await openGallery(page)
    const enchantments = largestCard(page, 'hover').locator('.resources-effect-ledger').first()
    const rows = enchantments.locator('.ledger-row')
    const row = enchantmentRow(enchantments, 'Flame Strike')
    const tooltip = page.locator('.hover-card[data-kind="enchantment"]')
    for (const isOpen of [true, false, true]) {
      await row.getByText('Flame Strike').tap()
      await expect(tooltip).toHaveCount(isOpen ? 1 : 0)
      await expect(rows).toHaveCount(5)
    }
    await row.locator('.resources-bonus-empty').first().tap()
    await expect(rows).toHaveCount(5)
  })

  test('a tooltip that a tap has opened outlives what the browser says of a mouse that did not move', async ({
    page,
  }) => {
    await openGallery(page)
    const card = largestCard(page, 'hover')
    const tooltips = page.locator('.hover-card:not(.hover-card--preview)')
    for (const name of [
      enchantmentRow(card.locator('.resources-effect-ledger').first(), 'Flame Strike').getByText(
        'Flame Strike',
      ),
      card.locator('.resources-note-marker').first(),
    ]) {
      for (const isOpen of [true, false, true]) {
        await name.tap()
        await expect(tooltips).toHaveCount(isOpen ? 1 : 0)
        await name.evaluate((name) => {
          const underMouse = document.elementFromPoint(0, 0)!
          const atRest = { bubbles: true, clientX: 0, clientY: 0 }
          name.dispatchEvent(new MouseEvent('mouseout', { ...atRest, relatedTarget: underMouse }))
          underMouse.dispatchEvent(new MouseEvent('mouseover', { ...atRest, relatedTarget: name }))
        })
        await page.evaluate(
          () => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))),
        )
        await expect(tooltips).toHaveCount(isOpen ? 1 : 0)
      }
      await name.hover()
      await page.mouse.move(0, 0)
      await expect(tooltips).toHaveCount(0)
      await name.tap()
      await expect(tooltips).toHaveCount(1)
      await card.getByText('Crit range').tap()
      await expect(tooltips).toHaveCount(0)
    }
  })

  test('a tap on an item’s name opens the item and leaves no tooltip', async ({ page }) => {
    const { slug } = capturedRing
    await page.route('**/v1/**', async (route) => {
      const { pathname } = new URL(route.request().url())
      const answer = {
        '/v1/items': { total: 0, limit: 200, offset: 0, items: [] },
        [`/v1/items/${slug}`]: capturedRing,
        [`/v1/items/${capturedRunearm.slug}`]: capturedRunearm,
        [`/v1/sets/${capturedSet.slug}`]: capturedSet,
      }[pathname]
      if (answer) await route.fulfill({ json: answer })
      else await route.fallback()
    })
    await page.goto(`/resources/items/${slug}`)
    const detail = page.getByRole('region', { name: 'Item details', exact: true })
    await detail.locator('.ledger-row--heading').filter({ hasText: capturedSet.name }).hover()
    const setCard = page.locator('.hover-card[data-kind="set"]')
    await expect(setCard).toBeVisible()
    await page.keyboard.press('Alt')
    await expect(setCard).toHaveClass(/hover-card--pinned/)
    await setCard.getByRole('button', { name: capturedRunearm.name }).tap()
    await expect(
      detail.getByRole('heading', { name: capturedRunearm.name, exact: true }),
    ).toBeVisible()
    await expect(page.locator('.hover-card')).toHaveCount(0)
  })
})
