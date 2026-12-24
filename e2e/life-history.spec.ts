import { expect, test, type Page } from '@playwright/test'
import { STUB_CHARACTERS } from '../src/features/character/data/stubCharacters'
import type { Life } from '../src/features/character/types'

const ROW_WIDTHS_PX = [
  320, 340, 360, 375, 390, 412, 430, 460, 480, 520, 560, 599, 600, 640, 680, 720, 768, 769, 800,
  860, 899, 900, 960, 1024, 1100, 1200, 1300, 1440,
]
const LONGEST_CLASS_SPLIT = [
  { classId: 'acolyte-of-the-skin', levels: 8 },
  { classId: 'arcane-trickster', levels: 6 },
  { classId: 'dragon-disciple', levels: 6 },
]
const SHORT_LIFE_NUMBER = 12

const [thordak, ...otherCharacters] = STUB_CHARACTERS
const characters = [
  {
    ...thordak,
    lives: thordak.lives.map((life, index): Life => {
      const isCurrent = index === thordak.currentLifeIndex
      if (isCurrent || index === thordak.currentLifeIndex - 1)
        return {
          ...life,
          name: isCurrent ? 'Khyber' : 'The last life before the reaper',
          race: 'dhampir-dark-bargainer',
          classes: LONGEST_CLASS_SPLIT,
        }
      return index === 0 ? { ...life, name: 'Io' } : life
    }),
  },
  ...otherCharacters,
]

test.beforeEach(async ({ page }) => {
  await page.addInitScript((storedCharacters) => {
    localStorage.setItem('ddo-characters', storedCharacters)
  }, JSON.stringify(characters))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/characters')
  await expect(page.locator('.life-entry').first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
})

async function resizeTo(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await expect
    .poll(async () => (await page.locator('.app-nav-bar').boundingBox())!.width)
    .toBe(width < 900 ? 56 : 236)
}

async function viewLife(page: Page, lifeNumber: number): Promise<void> {
  const row = page.locator('.life-entry').filter({ hasText: new RegExp(`^Life ${lifeNumber}\\D`) })
  await row.getByRole('button', { name: new RegExp(`^Life ${lifeNumber}\\b`) }).click()
  await expect(row).toHaveClass(/selected/)
}

interface LifeRowLayout {
  life: string
  height: number
  parts: { part: string; x: number; y: number; width: number; height: number }[]
  overlaps: string[]
}

function lifeRowLayouts(page: Page): Promise<LifeRowLayout[]> {
  return page.locator('.life-entry').evaluateAll((rows) =>
    rows.map((row) => {
      const origin = row.getBoundingClientRect()
      const parts: LifeRowLayout['parts'] = []
      function addPart(part: string, { x, y, width, height }: DOMRect): void {
        if (width > 0 && height > 1)
          parts.push({ part, x: x - origin.x, y: y - origin.y, width, height })
      }
      function addText(selector: string): void {
        const walker = document.createTreeWalker(row.querySelector(selector)!, NodeFilter.SHOW_TEXT)
        while (walker.nextNode()) {
          const range = document.createRange()
          range.selectNodeContents(walker.currentNode)
          for (const rect of range.getClientRects())
            addPart(`${selector} ${walker.currentNode.textContent}`, rect)
        }
      }
      addText('.life-number')
      addText('.life-summary')
      const name = row.querySelector('.life-name')!
      const nameRange = document.createRange()
      const nameText = document.createTreeWalker(name, NodeFilter.SHOW_TEXT).nextNode()!
      nameRange.selectNodeContents(nameText)
      const [nameStart] = nameRange.getClientRects()
      addPart(
        `.life-name ${name.textContent}`,
        new DOMRect(
          nameStart.x,
          nameStart.y,
          Math.min(nameStart.width, name.getBoundingClientRect().right - nameStart.x),
          nameStart.height,
        ),
      )
      for (const button of row.querySelectorAll('.life-actions button'))
        addPart(button.textContent!, button.getBoundingClientRect())
      const overlaps = parts.flatMap((first, index) =>
        parts
          .slice(index + 1)
          .filter(
            (second) =>
              Math.min(first.x + first.width, second.x + second.width) -
                Math.max(first.x, second.x) >
                0.5 &&
              Math.min(first.y + first.height, second.y + second.height) -
                Math.max(first.y, second.y) >
                0.5,
          )
          .map((second) => `${first.part} over ${second.part}`),
      )
      for (const part of parts)
        if (part.x < -0.5 || part.x + part.width > origin.width + 0.5)
          overlaps.push(`${part.part} leaves the row`)
      return {
        life: row.querySelector('.life-number')!.textContent!,
        height: origin.height,
        parts,
        overlaps,
      }
    }),
  )
}

function roundedLayouts(layouts: LifeRowLayout[]): unknown[] {
  return layouts.map(({ life, height, parts }) => ({
    life,
    height: Math.round(height),
    parts: parts.map(({ part, x, y }) => [part, Math.round(x), Math.round(y)]),
  }))
}

test('viewing a life moves nothing in any row, and nothing in a row overlaps, from 320 to 1440px', async ({
  page,
}) => {
  test.slow()
  const changes: string[] = []
  for (const width of ROW_WIDTHS_PX) {
    await resizeTo(page, width)
    const layoutsByViewedLife = []
    for (const lifeNumber of [14, 13, SHORT_LIFE_NUMBER, 8]) {
      await viewLife(page, lifeNumber)
      const layouts = await lifeRowLayouts(page)
      expect
        .soft(
          layouts.flatMap((row) => row.overlaps),
          `${width}px`,
        )
        .toEqual([])
      layoutsByViewedLife.push(JSON.stringify(roundedLayouts(layouts)))
    }
    if (new Set(layoutsByViewedLife).size > 1) changes.push(`${width}px`)
  }
  expect(changes).toEqual([])
})

test('a life row grows only where its facts do not fit beside its name', async ({ page }) => {
  async function heights(width: number): Promise<number[]> {
    await resizeTo(page, width)
    return (await lifeRowLayouts(page)).map((row) => Math.round(row.height))
  }
  const [, , shortRowHeight] = await heights(1440)
  expect((await heights(1440))[1]).toBe(shortRowHeight)
  for (const width of [600, 768, 1024])
    expect((await heights(width))[2], `${width}px`).toBe(shortRowHeight)
  expect((await heights(375))[2]).toBeGreaterThan(shortRowHeight)
})

for (const width of [320, 375, 600, 768, 1440])
  test(`an open rename field stays clear of the buttons and the facts at ${width}px`, async ({
    page,
  }) => {
    await resizeTo(page, width)
    for (const lifeNumber of [14, 13, SHORT_LIFE_NUMBER]) {
      await viewLife(page, lifeNumber)
      const row = page.locator('.life-entry.selected')
      await row.locator('.life-name').click()
      const input = row.locator('.editable-text-input')
      await expect(input).toBeFocused()
      const field = (await input.boundingBox())!
      const rowBox = (await row.boundingBox())!
      expect(field.width).toBeGreaterThanOrEqual(80)
      expect(field.x + field.width).toBeLessThanOrEqual(rowBox.x + rowBox.width)
      for (const other of await row
        .locator('.life-number, .life-summary, button.row-action-btn')
        .all()) {
        const box = (await other.boundingBox())!
        const isBeside = box.x >= field.x + field.width - 0.5 || box.x + box.width <= field.x + 0.5
        const isAboveOrBelow =
          box.y >= field.y + field.height - 0.5 || box.y + box.height <= field.y + 0.5
        expect(isBeside || isAboveOrBelow, (await other.textContent())!).toBe(true)
      }
      await input.fill('Renamed')
      await page.keyboard.press('Enter')
      await expect(row.locator('.life-name')).toHaveText('Renamed')
    }
  })
