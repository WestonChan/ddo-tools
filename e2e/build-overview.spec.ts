import { test, expect, type Locator, type Page } from '@playwright/test'

async function dragByPointer(page: Page, handle: Locator, target: Locator): Promise<void> {
  const handleBox = (await handle.boundingBox())!
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y - 12, { steps: 4 })
  const targetBox = (await target.boundingBox())!
  await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, {
    steps: 8,
  })
  await page.mouse.up()
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  await page.goto('/overview')
  await page.getByRole('region', { name: 'Hotbars', exact: true }).waitFor()
})

test('a filled slot shows its code without spilling the full ability name', async ({ page }) => {
  const polarRay = page.getByRole('button', { name: 'Slot 4: Polar Ray', exact: true })
  const statBlock = polarRay.locator('xpath=following-sibling::*[1]')
  await expect(polarRay).toContainText('PR')
  await expect(statBlock).toHaveCSS('width', '1px')
  await expect(statBlock).toHaveCSS('clip-path', 'inset(50%)')
})

for (const { platform, pinHint } of [
  { platform: 'MacIntel', pinHint: 'Option to pin' },
  { platform: 'Win32', pinHint: 'Alt to pin' },
]) {
  test(`the ability card uses the shared header and keeps room for "${pinHint}"`, async ({
    page,
  }) => {
    await page.addInitScript((emulatedPlatform) => {
      Object.defineProperty(window.navigator, 'platform', { get: () => emulatedPlatform })
    }, platform)
    await page.reload()
    const polarRay = page.getByRole('button', { name: 'Slot 4: Polar Ray', exact: true })
    await polarRay.hover()
    const card = page.locator('.hover-card[data-kind="ability"]')
    const kickerRow = card.locator('.detail-card__kicker-row')
    const pinStatus = card.locator('.hover-card__pin-status')
    await expect(kickerRow.locator('.section-label')).toHaveText('Ability')
    await expect(pinStatus).toHaveText(pinHint)
    const widthReservedBeyondPinStatus = async (): Promise<number> => {
      const kickerSpaceEnd = await kickerRow.evaluate(
        (row) =>
          row.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(row).paddingRight),
      )
      return (await pinStatus.boundingBox())!.x - kickerSpaceEnd
    }
    expect(await widthReservedBeyondPinStatus()).toBeGreaterThanOrEqual(0)
    await page.keyboard.press('Alt')
    await expect(pinStatus).toHaveText(
      `${platform === 'MacIntel' ? 'Option' : 'Alt'} unpin, Esc close`,
    )
    expect(await widthReservedBeyondPinStatus()).toBeGreaterThanOrEqual(0)
  })
}

test('dragging a pool ability onto an empty slot places it there and keeps the page', async ({
  page,
}) => {
  const nukesBar = page
    .getByRole('region', { name: 'Hotbars', exact: true })
    .getByRole('group', { name: 'Nukes', exact: true })
  const quickenSpell = page
    .getByRole('region', { name: 'Ability pools', exact: true })
    .getByRole('button', { name: 'Quicken Spell', exact: true })

  await dragByPointer(page, quickenSpell, nukesBar.getByRole('listitem').nth(6))

  await expect(
    nukesBar.getByRole('button', { name: 'Slot 7: Quicken Spell', exact: true }),
  ).toBeVisible()
  await expect(nukesBar.getByRole('listitem').nth(7)).toHaveAccessibleName('Slot 8: empty')
  await expect(page).toHaveURL(/\/overview$/)
})
