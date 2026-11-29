import { expect, test } from '@playwright/test'
import { COMPONENT_GALLERY_SECTIONS } from '../src/features/resources/dev/componentGallerySections'

for (const width of [1440, 375]) {
  test(`mixed cost lists keep equal name gaps in both card variants at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/dev/components')
    await expect(page.locator('.cost-line--named').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (const variant of ['pane', 'hover']) {
      const lists = await page
        .locator(`.component-gallery__figure .detail-card--${variant}`)
        .evaluateAll((cards) =>
          cards.flatMap((card) =>
            [...card.querySelectorAll('.resources-item-source-price, .resources-recipe-row__costs')]
              .filter(
                (list) =>
                  list.querySelector('.resources-hover-anchor') &&
                  [...list.querySelectorAll('.cost-line__name')].some(
                    (name) => !name.querySelector('.resources-hover-anchor'),
                  ),
              )
              .map((list) =>
                [...list.querySelectorAll('.cost-line--named')].map((line) => {
                  const quantity = line.querySelector('.cost-line__quantity')!
                  const name = line.querySelector('.cost-line__name')!
                  const quantityRange = document.createRange()
                  quantityRange.selectNodeContents(quantity)
                  quantityRange.setEnd(
                    quantity.lastChild!,
                    quantity.lastChild!.textContent!.trimEnd().length,
                  )
                  const text = document.createTreeWalker(name, NodeFilter.SHOW_TEXT).nextNode()!
                  const firstGlyph = document.createRange()
                  firstGlyph.setStart(text, 0)
                  firstGlyph.setEnd(text, 1)
                  return {
                    text: line.textContent,
                    gap:
                      firstGlyph.getBoundingClientRect().left -
                      quantityRange.getBoundingClientRect().right,
                  }
                }),
              ),
          ),
        )
      expect(lists.length).toBeGreaterThan(0)
      for (const list of lists) {
        const gaps = list.map((line) => line.gap)
        expect
          .soft(Math.max(...gaps) - Math.min(...gaps), `${variant}: ${JSON.stringify(list)}`)
          .toBeLessThanOrEqual(0.5)
      }
    }
  })
}

test('recipe boundaries are stronger than cost line spacing in pane and tooltip', async ({
  page,
}) => {
  await page.goto('/dev/components')
  const specimen = page.locator('.component-gallery__specimen').filter({
    has: page.getByRole('heading', { name: 'Recipe outputs and costs', exact: true }),
  })
  await expect(specimen).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const variant of ['pane', 'hover']) {
    const spacing = await specimen.locator(`.detail-card--${variant}`).evaluate((card) => {
      const rows = [...card.querySelectorAll('.resources-recipe-row')]
      return {
        costs: rows.flatMap((row) => {
          const lines = [...row.querySelectorAll('.cost-line')]
          return lines
            .slice(1)
            .map(
              (line, index) =>
                line.getBoundingClientRect().top - lines[index].getBoundingClientRect().bottom,
            )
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
    for (const gap of spacing.costs) expect(gap, `${variant} cost lines`).toBeCloseTo(3)
    expect(spacing.recipes.length).toBeGreaterThan(1)
    for (const { name, gap } of spacing.recipes)
      expect.soft(gap, `${variant}: before ${name}`).toBeGreaterThan(Math.max(...spacing.costs))
  }
})

test('every gallery section uses seeded data without requesting the API', async ({ page }) => {
  const apiRequests: string[] = []
  await page.route('**/v1/**', async (route) => {
    apiRequests.push(route.request().url())
    await route.fulfill({ status: 500, body: 'Unexpected gallery API request' })
  })
  await page.goto('/dev/components')
  await expect(
    page.getByRole('heading', { name: 'Interface components', exact: true }),
  ).toBeVisible()
  for (const section of COMPONENT_GALLERY_SECTIONS) {
    await page.getByRole('link', { name: section.label, exact: true }).click()
    await expect(
      page.getByRole('heading', { name: section.label, exact: true, level: 2 }),
    ).toBeInViewport()
  }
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
  await appliedSpecimen.getByRole('button', { name: 'Show applied · 6', exact: true }).click()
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
  await rejectedSpecimen.getByRole('button', { name: 'Show applied · 1', exact: true }).click()
  await expect(
    rejectedSpecimen.getByRole('button', { name: 'Remove Pack: Sharn', exact: true }),
  ).toBeVisible()
  await expect(
    rejectedSpecimen.getByRole('button', { name: 'Remove Pack: Renamed pack', exact: true }),
  ).toHaveCount(0)
  expect(apiRequests).toEqual([])
})
