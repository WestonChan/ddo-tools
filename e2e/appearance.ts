import { expect, type Page } from '@playwright/test'
import { ACCENT_PRESETS } from '../src/lib/accent'

export interface Appearance {
  theme: 'Dark' | 'Light'
  accent: string
}

export const ALL_APPEARANCES: readonly Appearance[] = (['Dark', 'Light'] as const).flatMap(
  (theme) => ACCENT_PRESETS.map(({ name }) => ({ theme, accent: name })),
)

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

export function contrastRatio(background: number[], foreground: number[]): number {
  const luminance = (color: number[]): number =>
    [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
      const channel = color[index] / 255
      return (
        sum + weight * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      )
    }, 0)
  const backgroundLuminance = luminance(background)
  const foregroundLuminance = luminance(foreground)
  return (
    (Math.max(backgroundLuminance, foregroundLuminance) + 0.05) /
    (Math.min(backgroundLuminance, foregroundLuminance) + 0.05)
  )
}
