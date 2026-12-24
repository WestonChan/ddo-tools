import { expect, test, type Locator, type Page } from '@playwright/test'

const VIEWPORTS = [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
]

const NAME_MINIMUM_WIDTH_PX = 120

const LONG_NAME = 'Legendary Cataclysmic Repeating Heavy Crossbow'
const NAME_BESIDE_SHORT_FACTS = 'Gallery Sling'
const NAME_ABOVE_LONG_FACTS = 'Gallery Bow'

interface ItemRowMeasurement {
  name: string
  nameWidth: number
  isNameCut: boolean
  areFactsCut: boolean
  areFactsBelowName: boolean | null
}

async function openItemRows(page: Page): Promise<Locator> {
  await page.goto('/dev/components')
  const rows = page
    .locator('.component-gallery__specimen')
    .filter({ has: page.getByRole('heading', { name: 'Items with chest text', exact: true }) })
    .locator('.resources-source-item-row')
  await expect(rows).toHaveCount(10)
  await page.evaluate(() => document.fonts.ready)
  return rows
}

function measureRows(rows: Locator): Promise<ItemRowMeasurement[]> {
  return rows.evaluateAll((elements) => {
    function isTextCut(element: Element): boolean {
      const text = document.createRange()
      text.selectNodeContents(element)
      const textBox = text.getBoundingClientRect()
      const row = element.closest('.resources-source-item-row')!.getBoundingClientRect()
      const box = element.getBoundingClientRect()
      return (
        box.width === 0 ||
        element.scrollWidth > element.clientWidth ||
        element.scrollHeight > element.clientHeight ||
        textBox.left < row.left - 1 ||
        textBox.right > row.right + 1
      )
    }
    return elements.map((row) => {
      const name = row.firstElementChild!
      const facts = row.querySelector('.resources-source-item-details')
      return {
        name: name.textContent!,
        nameWidth: name.getBoundingClientRect().width,
        isNameCut: isTextCut(name),
        areFactsCut: facts !== null && isTextCut(facts),
        areFactsBelowName:
          facts && facts.getBoundingClientRect().top >= name.getBoundingClientRect().bottom - 1,
      }
    })
  })
}

for (const viewport of VIEWPORTS)
  test(`chest text never cuts an item's name at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const measurements = await measureRows(await openItemRows(page))
    expect(measurements.filter((row) => row.isNameCut).map((row) => row.name)).toEqual([])
    for (const row of measurements)
      expect.soft(row.nameWidth, row.name).toBeGreaterThanOrEqual(NAME_MINIMUM_WIDTH_PX)
    expect(measurements.filter((row) => row.areFactsCut).map((row) => row.name)).toEqual([])
  })

test('long chest text goes under the name and short text stays beside it', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  const measurements = await measureRows(await openItemRows(page))
  const factsPlacements = (name: string): Array<boolean | null> =>
    measurements.filter((row) => row.name === name).map((row) => row.areFactsBelowName)
  expect(factsPlacements(LONG_NAME)).toEqual([true, true])
  expect(factsPlacements(NAME_ABOVE_LONG_FACTS)).toEqual([true, true])
  expect(factsPlacements(NAME_BESIDE_SHORT_FACTS)).toEqual([false, false])
})
