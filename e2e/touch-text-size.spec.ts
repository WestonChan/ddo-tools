import { expect, test, type Locator, type Page } from '@playwright/test'

async function expectTouchTextSize(page: Page, control: Locator, chips?: Locator): Promise<void> {
  await expect(control).toBeVisible()
  const undersized = await page.evaluate(
    async (buttons) => {
      function smallFields(): { field: string; size: string }[] {
        return Array.from(
          document.querySelectorAll<HTMLElement>('input, textarea, select, [contenteditable]'),
        ).flatMap((field) => {
          if (
            field instanceof HTMLInputElement &&
            /^(button|checkbox|color|file|hidden|image|radio|range|reset|submit)$/.test(field.type)
          )
            return []
          if (field.hasAttribute('contenteditable') && !field.isContentEditable) return []
          const size = getComputedStyle(field).fontSize
          return parseFloat(size) >= 16 ? [] : [{ field: field.outerHTML, size }]
        })
      }
      const failures = smallFields()
      for (const chip of buttons as HTMLButtonElement[]) {
        chip.click()
        while (
          chip.getAttribute('aria-expanded') !== 'true' ||
          !document.querySelector('.anchored-menu input')
        )
          await new Promise(requestAnimationFrame)
        failures.push(...smallFields())
        chip.click()
        while (chip.getAttribute('aria-expanded') !== 'false')
          await new Promise(requestAnimationFrame)
      }
      return failures
    },
    (await chips?.elementHandles()) ?? [],
  )
  expect(undersized).toEqual([])
}

async function openResourceSearch(page: Page): Promise<void> {
  await page.route('**/v1/**', (route) =>
    route.fulfill({ json: { items: [], total: 0, limit: 200, offset: 0 } }),
  )
  await page.goto('/resources/items')
  await page.getByRole('searchbox').waitFor()
}

test.describe('touch text entry', () => {
  test.use({ hasTouch: true })

  test.beforeEach(async ({ page }) => {
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
  })

  test('all filter fields and a socket search in the component gallery', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/dev/components')
    const filters = page.locator('article:has(h3:text-is("Every chip"))')
    const chips = filters.locator('button[aria-haspopup="listbox"]')
    await chips.first().waitFor()
    await expectTouchTextSize(page, chips.first(), chips)
    const specimen = page
      .locator('article')
      .filter({ has: page.getByRole('heading', { name: 'Filled socket choices', exact: true }) })
    await specimen.locator('.detail-card--pane [data-row-key="socket-0"]').click()
    await expectTouchTextSize(page, page.getByRole('searchbox'))
  })

  test('the narrow filter keeps its whole placeholder at the original size', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/dev/components')
    const filters = page.locator('article:has(h3:text-is("Every chip"))')
    await filters.getByRole('button', { name: 'Damage ability', exact: true }).click()
    const search = page.getByPlaceholder('Find damage ability…')
    await expect(search).toBeFocused()
    await expect(search).toHaveCSS('font-size', '16px')
    const placeholder = await search.evaluate((field: HTMLInputElement) => {
      const style = getComputedStyle(field, '::placeholder')
      const text = document.createElement('span')
      text.style.font = style.font
      text.style.whiteSpace = 'pre'
      text.textContent = field.placeholder
      document.body.append(text)
      const width = text.getBoundingClientRect().width
      text.remove()
      return { size: style.fontSize, width, available: field.clientWidth }
    })
    expect(placeholder.size).toBe('13px')
    expect(placeholder.width).toBeLessThanOrEqual(placeholder.available)
  })

  test('resource search and both range bounds', async ({ page }) => {
    await openResourceSearch(page)
    await page.getByRole('button', { name: 'Minimum level', exact: true }).click()
    await expect(page.getByRole('spinbutton')).toHaveCount(2)
    await expectTouchTextSize(page, page.getByRole('searchbox'))
  })

  test('life names, roster names and confirmation', async ({ page }) => {
    await page.goto('/characters')
    await page.locator('.life-entry.selected .life-name').click()
    await expectTouchTextSize(page, page.locator('.editable-text-input'))
    await page.keyboard.press('Escape')
    await page
      .getByRole('button', { name: /^Rename / })
      .first()
      .click()
    await expectTouchTextSize(page, page.locator('.roster-row-name-input'))
    await page.keyboard.press('Escape')
    await page
      .getByRole('button', { name: /^Apply / })
      .first()
      .click()
    await expectTouchTextSize(page, page.getByPlaceholder('Apply'))
  })

  test('hotbars, stat groups and the item clicky picker', async ({ page }) => {
    await page.goto('/overview')
    await page.getByLabel('Group name').first().waitFor()
    await expect(page.getByLabel('Bar name').first()).toBeVisible()
    await page.getByRole('button', { name: 'Add item…', exact: true }).click()
    await expectTouchTextSize(page, page.getByRole('searchbox'))
  })

  test('class and nested rules cannot shrink text entry or reduce larger inherited type', async ({
    page,
  }) => {
    await page.goto('/')
    await page.addStyleTag({
      content: `
      .small { font-size: 10px; }
      .panel .row { & .small.nested { font-size: 11px; } }
      .large { font-size: 20px; }
    `,
    })
    await page.evaluate(() => {
      const panel = document.createElement('div')
      panel.className = 'panel'
      panel.innerHTML = `
        <input class="small">
        <div class="row">
          <textarea></textarea><select></select>
          <div contenteditable></div><div contenteditable="true"></div>
          <div contenteditable="plaintext-only"></div>
        </div>
        <div class="large"><div contenteditable></div></div>
      `
      const row = panel.querySelector('.row')!
      for (const type of [
        'text',
        'search',
        'email',
        'number',
        'password',
        'tel',
        'url',
        'date',
        'datetime-local',
        'month',
        'time',
        'week',
      ]) {
        const input = document.createElement('input')
        input.type = type
        row.append(input)
      }
      for (const field of row.children) field.className = 'small nested'
      document.body.append(panel)
    })
    await expectTouchTextSize(page, page.locator('.panel textarea'))
    await expect(page.locator('.large [contenteditable]')).toHaveCSS('font-size', '20px')
  })
})

test('mouse search keeps its original text size', async ({ page }) => {
  await openResourceSearch(page)
  await expect(page.getByRole('searchbox')).toHaveCSS('font-size', '13px')
})
