import { expect, type Page } from '@playwright/test'

export interface Appearance {
  theme: 'Dark' | 'Light'
  accent: 'Gold' | 'Arcane' | 'Moss' | 'Rust' | 'Violet'
}

export const COMPARED_APPEARANCES: readonly Appearance[] = [
  { theme: 'Dark', accent: 'Gold' },
  { theme: 'Light', accent: 'Gold' },
  { theme: 'Dark', accent: 'Violet' },
]

export async function chooseAppearance(page: Page, { theme, accent }: Appearance): Promise<void> {
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  for (const [groupName, choice] of [
    ['Theme', theme],
    ['Accent', accent],
  ]) {
    const button = page
      .getByRole('group', { name: groupName, exact: true })
      .getByRole('button', { name: choice, exact: true })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
  }
  await page.goBack()
}

export async function tokenColor(page: Page, token: `--${string}`): Promise<string> {
  return page.evaluate((token) => {
    const sample = document.createElement('span')
    sample.style.color = `var(${token})`
    document.body.append(sample)
    const { color } = getComputedStyle(sample)
    sample.remove()
    return color
  }, token)
}
