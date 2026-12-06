import type { Page } from '@playwright/test'
import { COMPONENT_GALLERY_SECTIONS } from '../src/features/resources/dev/componentGallerySections'

export const GALLERY_FOCUS_SCOPES = [
  'shell',
  ...COMPONENT_GALLERY_SECTIONS.map((section) => section.id),
] as const

export async function startGalleryFocusWalk(page: Page, scope: string): Promise<void> {
  if (scope === 'shell') return
  await page.locator(`.component-gallery header[id="${scope}"]`).evaluate((header) => {
    header.tabIndex = -1
    header.focus()
    header.removeAttribute('tabindex')
  })
}

export async function galleryFocusStop(
  page: Page,
  scope: string,
): Promise<'inside' | 'outside' | 'skip'> {
  return page.evaluate((scope) => {
    const section = document.activeElement?.closest('.component-gallery .page-section')
    if (scope !== 'shell')
      return section?.querySelector('header[id]')?.id === scope ? 'inside' : 'outside'
    if (!section) return 'inside'
    const stops = [
      ...document.querySelectorAll<HTMLElement>(
        '.component-gallery a[href], .component-gallery button, .component-gallery input, .component-gallery select, .component-gallery textarea, .component-gallery [tabindex]',
      ),
    ].filter(
      (element) =>
        element.tabIndex >= 0 &&
        !element.matches(':disabled') &&
        element.getClientRects().length > 0 &&
        getComputedStyle(element).visibility !== 'hidden',
    )
    stops.at(-1)?.focus()
    return 'skip'
  }, scope)
}
