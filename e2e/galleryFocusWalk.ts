import type { Page } from '@playwright/test'
import {
  COMPONENT_GALLERY_SECTIONS,
  type ComponentGallerySectionId,
} from '../src/features/resources/dev/componentGallerySections'

const galleryWalkPartitionCounts: Partial<Record<ComponentGallerySectionId, number>> = {
  facts: 1,
  enchantments: 8,
  augments: 16,
  sources: 12,
  'source-cards': 6,
  clickies: 1,
}

export interface GalleryFocusScope {
  section: ComponentGallerySectionId | 'shell'
  partition: number
  partitionCount: number
}

export const GALLERY_FOCUS_SCOPES: readonly GalleryFocusScope[] = [
  { section: 'shell', partition: 0, partitionCount: 1 },
  ...COMPONENT_GALLERY_SECTIONS.flatMap((section) => {
    const partitionCount = galleryWalkPartitionCounts[section.id] ?? 4
    return Array.from({ length: partitionCount }, (_, partition) => ({
      section: section.id,
      partition,
      partitionCount,
    }))
  }),
]

export async function startGalleryFocusWalk(
  page: Page,
  scope: GalleryFocusScope,
): Promise<boolean> {
  if (scope.section === 'shell') return true
  return page
    .locator(`.component-gallery header[id="${scope.section}"]`)
    .evaluate((header, { partition, partitionCount }) => {
      const stops = [
        ...header
          .closest('.page-section')!
          .querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]'),
      ].filter(
        (element) =>
          element.tabIndex >= 0 &&
          !element.matches(':disabled') &&
          element.getClientRects().length > 0 &&
          getComputedStyle(element).visibility !== 'hidden',
      )
      const start = Math.floor((stops.length * partition) / partitionCount)
      const end = Math.floor((stops.length * (partition + 1)) / partitionCount)
      if (start === end) return false
      for (const stop of stops.slice(start, end)) stop.dataset.galleryFocusWalk = ''
      if (start > 0) stops[start - 1].focus()
      else {
        header.tabIndex = -1
        header.focus()
        header.removeAttribute('tabindex')
      }
      return true
    }, scope)
}

export async function galleryFocusStop(
  page: Page,
  scope: GalleryFocusScope,
): Promise<'inside' | 'outside' | 'skip'> {
  return page.evaluate((scope) => {
    const section = document.activeElement?.closest('.component-gallery .page-section')
    if (scope.section !== 'shell') {
      return document.activeElement?.matches('[data-gallery-focus-walk]') ? 'inside' : 'outside'
    }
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
