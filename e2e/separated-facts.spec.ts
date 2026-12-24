import { expect, test, type Locator, type Page } from '@playwright/test'
import { GALLERY_FACTS_ROWS } from '../src/features/resources/dev/galleryFacts'
import { chooseAppearance, COMPARED_APPEARANCES, tokenColor } from './appearance'
import { sweepSeparators } from './separatedFactsAudit'

const SHORTENED_SPECIMEN = GALLERY_FACTS_ROWS.find((specimen) => specimen.isOneLine)!

function specimenRow(page: Page, title: string): Locator {
  return page
    .locator('.component-gallery__specimen')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
    .locator('.component-gallery__facts-frame')
    .first()
}

async function openGallery(page: Page): Promise<void> {
  await page.goto('/dev/components')
  await expect(page.locator('.separated-facts').first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function spokenTextsOf(rows: Locator[]): Promise<string[]> {
  const page = rows[0].page()
  const session = await page.context().newCDPSession(page)
  const backendNodeIds: number[] = []
  for (const row of rows) {
    await row.evaluate((element) => element.setAttribute('data-spoken-row', ''))
    const { result } = await session.send('Runtime.evaluate', {
      expression: "document.querySelector('[data-spoken-row]')",
    })
    const { node } = await session.send('DOM.describeNode', { objectId: result.objectId })
    backendNodeIds.push(node.backendNodeId)
    await row.evaluate((element) => element.removeAttribute('data-spoken-row'))
  }
  const { nodes } = await session.send('Accessibility.getFullAXTree')
  await session.detach()
  const nodesById = new Map(nodes.map((axNode) => [axNode.nodeId, axNode]))
  function spokenText(nodeId: string): string {
    const axNode = nodesById.get(nodeId)!
    if (axNode.role?.value === 'StaticText') return axNode.name!.value
    return (axNode.childIds ?? []).map(spokenText).join('')
  }
  return backendNodeIds.map((backendNodeId) =>
    spokenText(nodes.find((axNode) => axNode.backendDOMNodeId === backendNodeId)!.nodeId),
  )
}

test('a line is drawn 1px by 11px with 8px on either side', async ({ page }) => {
  await openGallery(page)
  const separators = specimenRow(page, 'Five facts').locator('.separated-facts__separator')
  await expect(separators).toHaveCount(4)
  expect(
    await separators.evaluateAll((elements) =>
      elements.map((element) => {
        const { backgroundSize, backgroundPosition, backgroundRepeat } = getComputedStyle(element)
        return {
          width: element.getBoundingClientRect().width,
          backgroundSize,
          backgroundPosition,
          backgroundRepeat,
        }
      }),
    ),
  ).toEqual(
    Array(4).fill({
      width: 17,
      backgroundSize: '1px 11px',
      backgroundPosition: '50% 50%',
      backgroundRepeat: 'no-repeat',
    }),
  )
})

for (const { title } of GALLERY_FACTS_ROWS.filter((specimen) => !specimen.isOneLine))
  test(`no line starts or ends a row at any width: ${title}`, async ({ page }) => {
    await openGallery(page)
    const sweep = await sweepSeparators(specimenRow(page, title), { minimum: 60, maximum: 420 })
    expect(sweep.strays).toEqual([])
    expect(sweep.drawnCount).toBeGreaterThan(0)
    expect(sweep.wrappedCount).toBeGreaterThan(0)
  })

for (const { title } of GALLERY_FACTS_ROWS.filter((specimen) => /links|boxes/.test(specimen.title)))
  test(`no line starts or ends a row whatever the length of the facts: ${title}`, async ({
    page,
  }) => {
    await openGallery(page)
    const frame = specimenRow(page, title)
    const drawnCounts: number[] = []
    for (const factLength of [1, 2, 3, 4, 5, 6, 8, 10, 13]) {
      for (const shortenedParity of [0, 1]) {
        await frame.evaluate(
          (element, { factLength, shortenedParity }) => {
            const holders = [...element.querySelectorAll<HTMLElement>('.separated-facts *')]
              .filter((holder) => !holder.closest('.separated-facts__separator'))
              .flatMap((holder) =>
                holder.firstChild instanceof Text && holder.firstChild.data.trim() ? [holder] : [],
              )
            holders.forEach((holder, holderIndex) => {
              const text = holder.firstChild as Text
              holder.dataset.wholeText ??= text.data
              text.data =
                holderIndex % 2 === shortenedParity
                  ? holder.dataset.wholeText.slice(0, factLength)
                  : holder.dataset.wholeText
            })
          },
          { factLength, shortenedParity },
        )
        const sweep = await sweepSeparators(frame, { minimum: 30, maximum: 260 })
        expect.soft(sweep.strays, `${factLength} characters`).toEqual([])
        drawnCounts.push(sweep.drawnCount)
      }
    }
    expect(Math.min(...drawnCounts)).toBeGreaterThan(0)
  })

test('no line starts or ends a row that a boxed fact fits to a fraction of a pixel', async ({
  page,
}) => {
  await openGallery(page)
  const smallestLayoutUnitPx = 1 / 64
  const sweep = await sweepSeparators(specimenRow(page, 'Wrapped links'), {
    minimum: 150,
    maximum: 200,
    step: smallestLayoutUnitPx,
  })
  expect(sweep.strays).toEqual([])
  expect(sweep.drawnCount).toBeGreaterThan(0)
})

test('no line is drawn through or after the ellipsis of a row cut short', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1200 })
  await openGallery(page)
  const frames = await specimenRow(page, SHORTENED_SPECIMEN.title).evaluate((frame) => {
    const sheet = document.createElement('div')
    sheet.id = 'shortened-rows'
    sheet.style.cssText =
      'position: fixed; inset: 0; z-index: 9999; display: flex; flex-wrap: wrap; align-content: start; gap: 4px; background: white; --border-strong: red'
    for (let widthPx = 30; widthPx <= 330; widthPx++) {
      const copy = frame.cloneNode(true) as HTMLElement
      copy.style.cssText = `width: ${widthPx}px; border: 0; color: black; line-height: 20px`
      sheet.append(copy)
    }
    document.body.append(sheet)
    const ellipsis = document.createElement('span')
    ellipsis.textContent = '…'
    ellipsis.style.font = getComputedStyle(sheet.firstElementChild!).font
    sheet.append(ellipsis)
    const ellipsisWidth = ellipsis.getBoundingClientRect().width
    ellipsis.remove()
    return [...sheet.children].map((copy) => {
      const { left, top, width, height } = copy.getBoundingClientRect()
      const facts = copy.querySelector('.separated-facts')!
      return { left, top, width, height, ellipsisWidth, isCut: facts.scrollWidth > width }
    })
  })
  expect(frames.every((frame) => frame.isCut)).toBe(true)
  const screenshot = (await page.screenshot()).toString('base64')
  const drawnRows = await page.evaluate(
    async ({ screenshot, frames }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${screenshot}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      return frames.map(({ left, top, width, height, ellipsisWidth }) => {
        const { data } = context.getImageData(left, top, width, height)
        const lineColumns = new Set<number>()
        let textEnd = 0
        for (let index = 0; index < data.length; index += 4) {
          const column = (index / 4) % width
          const [red, green] = [data[index], data[index + 1]]
          if (red > 200 && green < 120) lineColumns.add(column)
          else if (red < 200) textEnd = Math.max(textEnd, column)
        }
        return { width, ellipsisStart: textEnd - ellipsisWidth, lineColumns: [...lineColumns] }
      })
    },
    { screenshot, frames },
  )
  expect(drawnRows.some(({ lineColumns }) => lineColumns.length >= 3)).toBe(true)
  expect(
    drawnRows.filter(({ lineColumns, ellipsisStart }) =>
      lineColumns.some((column) => column > ellipsisStart),
    ),
  ).toEqual([])
})

test('copied text and the accessibility tree have a comma and a space between facts', async ({
  page,
}) => {
  await openGallery(page)
  const rows = GALLERY_FACTS_ROWS.map(({ title }) =>
    specimenRow(page, title).locator('.separated-facts'),
  )
  const plainTexts = GALLERY_FACTS_ROWS.map(({ facts }) =>
    facts.map((fact) => (typeof fact === 'string' ? fact : fact.label)).join(', '),
  )
  const copiedTexts: string[] = []
  for (const row of rows)
    copiedTexts.push(
      await row.evaluate((element) => {
        getSelection()!.selectAllChildren(element)
        return getSelection()!.toString()
      }),
    )
  expect(copiedTexts).toEqual(plainTexts)
  expect(await spokenTextsOf(rows)).toEqual(plainTexts)
})

test('a control named by separated facts has a comma and a space in its name', async ({ page }) => {
  await openGallery(page)
  const heading = page
    .locator('.component-gallery__specimen')
    .filter({
      has: page.getByRole('heading', { name: 'Several recipes on every pick', exact: true }),
    })
    .locator('.detail-card--pane .detail-card__section-toggle')
  await heading.click()
  await expect(heading).toHaveAttribute('aria-expanded', 'false')
  expect((await spokenTextsOf([heading]))[0]).toMatch(/^cost to craft ?3 picks, \d+ ingredients$/i)
  await expect(heading).toHaveAccessibleName(/^Cost to craft 3 picks, \d+ ingredients$/)
})

test('what facts and folds draw follows the theme and accent picked in Settings while the page stays open', async ({
  page,
}) => {
  await openGallery(page)
  const separator = specimenRow(page, 'Two facts').locator('.separated-facts__separator')
  const outputFold = page.locator('.resources-recipe-row__makes .detail-card__more').first()
  const lineColors = new Set<string>()
  for (const appearance of COMPARED_APPEARANCES) {
    await chooseAppearance(page, appearance)
    const lineColor = await tokenColor(page, '--border-strong')
    lineColors.add(lineColor)
    await expect(separator).toHaveCSS(
      'background-image',
      `linear-gradient(${lineColor}, ${lineColor})`,
    )
    await expect(outputFold).toHaveCSS('color', await tokenColor(page, '--text-faint'))
  }
  expect(lineColors.size).toBe(2)
})

async function openAppliedBonuses(page: Page): Promise<Locator> {
  const specimen = page
    .locator('.component-gallery__specimen')
    .filter({ has: page.getByRole('heading', { name: 'Applied bonus filters', exact: true }) })
  await specimen.getByRole('button', { name: 'Show applied, 4', exact: true }).click()
  return specimen.getByRole('region', { name: 'Applied filters', exact: true })
}

test('an applied bonus filter follows the theme and accent picked in Settings while the page stays open', async ({
  page,
}) => {
  await openGallery(page)
  const nameColors = new Set<string>()
  for (const appearance of COMPARED_APPEARANCES) {
    await chooseAppearance(page, appearance)
    const [name, qualifier] = [
      await tokenColor(page, '--text-accent'),
      await tokenColor(page, '--text-muted'),
    ]
    nameColors.add(name)
    const badge = page.locator('.filter-applied-toggle .filter-count-badge').first()
    await expect(badge).toHaveCSS('background-color', await tokenColor(page, '--accent-fill'))
    await expect(badge).toHaveCSS('color', await tokenColor(page, '--text-inverse'))
    const value = (await openAppliedBonuses(page)).getByRole('button', {
      name: 'Remove Bonuses: Strength (Any type)',
      exact: true,
    })
    await expect(value.locator('.filter-applied-value-text')).toHaveCSS('color', name)
    await expect(value.locator('.filter-applied-qualifier')).toHaveCSS('color', qualifier)
  }
  expect(nameColors.size).toBe(COMPARED_APPEARANCES.length)
})

test('the longest applied bonus stays inside a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 })
  await openGallery(page)
  const appliedRow = await openAppliedBonuses(page)
  const row = (await appliedRow.boundingBox())!
  for (const value of await appliedRow.getByRole('button').all()) {
    const box = (await value.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(row.x + row.width)
    expect(await value.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0)
  }
})

for (const { place, path, rowSelector } of [
  { place: 'landing footer', path: '/', rowSelector: '.landing-footer' },
  { place: 'character list', path: '/characters', rowSelector: '.roster-list' },
  {
    place: 'item sources',
    path: '/dev/components',
    rowSelector: 'article:has(h3:text-is("Quests")) .detail-card--pane .resources-item-source-list',
  },
])
  test(`no line starts or ends a row of the ${place} on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto(path)
    await page.evaluate(() => document.fonts.ready)
    const row = page.locator(rowSelector).first()
    await expect(row.locator('.separated-facts').first()).toBeVisible()
    const widthPx = Math.round((await row.boundingBox())!.width)
    const sweep = await sweepSeparators(row, { minimum: 150, maximum: widthPx })
    expect(sweep.strays).toEqual([])
    expect(sweep.drawnCount).toBeGreaterThan(0)
    expect(sweep.wrappedCount).toBeGreaterThan(0)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0)
  })
