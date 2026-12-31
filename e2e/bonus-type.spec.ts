import { expect, test, type Page } from '@playwright/test'
import { tokenColor } from './appearance'

async function bonusTypeAppearance(
  page: Page,
  specimen: string,
  kind: 'augment' | 'enchantment',
): Promise<Record<string, string>> {
  const row = page
    .locator('.component-gallery__specimen')
    .filter({ has: page.getByRole('heading', { name: specimen, exact: true }) })
    .locator(`.detail-card--pane .ledger-row[data-hover-card-kind="${kind}"]`)
    .first()
  const anchor = kind === 'augment' ? row : row.locator('.resources-hover-anchor')
  await anchor.hover()
  const card = page.locator(`.hover-card[data-kind="${kind}"]`)
  const type = card.locator('.resources-enchantment-row > .resources-effect-type')
  await expect(type).toBeVisible()
  await expect(type).toHaveText(/\S/)
  const appearance = await type.evaluate((element) => {
    const style = getComputedStyle(element)
    const properties = Object.keys(document.createElement('span').style)
    return Object.fromEntries(
      properties.map((name) => [name, String(style[name as keyof CSSStyleDeclaration])]),
    )
  })
  await page.mouse.move(0, 0)
  await expect(card).toHaveCount(0)
  return appearance
}

test('augment and enchantment cards show bonus types in the same plain text', async ({ page }) => {
  await page.goto('/dev/components')
  await page.evaluate(() => document.fonts.ready)
  const augment = await bonusTypeAppearance(page, 'Dinosaur Bone mirror slot', 'augment')
  const enchantment = await bonusTypeAppearance(page, 'Several-line choice', 'enchantment')
  expect(augment).toEqual(enchantment)
  expect(augment).toMatchObject({
    color: await tokenColor(page, '--text-muted'),
    borderWidth: '0px',
    backgroundColor: 'rgba(0, 0, 0, 0)',
    backgroundImage: 'none',
    boxShadow: 'none',
    textTransform: 'none',
  })
})
