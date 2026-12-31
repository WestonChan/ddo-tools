import { expect, test, type Page } from '@playwright/test'
import {
  COMPONENT_GALLERY_SECTIONS,
  type ComponentGallerySectionId,
} from '../src/features/resources/dev/componentGallerySections'

const galleryWalkPartitionCounts: Partial<Record<ComponentGallerySectionId, number>> = {
  facts: 1,
  cards: 12,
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

const GALLERY_WALKS_PER_PAGE = 8

export async function clearGalleryFocusMarks(page: Page): Promise<void> {
  await page.locator('[data-gallery-focus-walk]').evaluateAll((elements) => {
    for (const element of elements) element.removeAttribute('data-gallery-focus-walk')
  })
}

async function galleryWalkReset(page: Page) {
  const initialScroll = await page.evaluateHandle(() =>
    [...document.querySelectorAll('*')]
      .filter(
        (element) =>
          element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight,
      )
      .map((element) => ({ element, left: element.scrollLeft, top: element.scrollTop })),
  )
  return async () => {
    await page.mouse.move(-1, -1)
    await page.keyboard.press('Escape')
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      document.getSelection()?.removeAllRanges()
    })
    await clearGalleryFocusMarks(page)
    await expect
      .poll(() =>
        initialScroll.evaluate((positions) => {
          const shifted = positions.filter(
            ({ element, left, top }) => element.scrollLeft !== left || element.scrollTop !== top,
          )
          const stateBeforeRestore = {
            hash: location.hash,
            scrollTop: document.querySelector('.app-content')?.scrollTop,
            selection: document.getSelection()?.rangeCount,
            bodyFocused: document.activeElement === document.body,
            hovered: document.querySelector(':hover')?.tagName,
            shifted: shifted.map(({ element }) => element.className),
            openCards: document.querySelectorAll('.hover-card:not(.hover-card--preview)').length,
            pinnedAnchors: document.querySelectorAll('[data-hover-card-pinned]').length,
            walkMarks: document.querySelectorAll('[data-gallery-focus-walk]').length,
          }
          for (const { element, left, top } of shifted)
            element.scrollTo({ left, top, behavior: 'instant' })
          if (stateBeforeRestore.hash) history.replaceState(history.state, '', location.pathname)
          return stateBeforeRestore
        }),
      )
      .toEqual({
        hash: '',
        scrollTop: 0,
        selection: 0,
        bodyFocused: true,
        hovered: undefined,
        shifted: [],
        openCards: 0,
        pinnedAnchors: 0,
        walkMarks: 0,
      })
  }
}

export function galleryFocusGroups(): GalleryFocusScope[][] {
  const [shell, ...sections] = GALLERY_FOCUS_SCOPES
  const groups = [[shell]]
  while (sections.length) groups.push(sections.splice(0, GALLERY_WALKS_PER_PAGE))
  return groups
}

export function shareGalleryWalkPage(
  viewport: { width: number; height: number },
  preparePage?: (page: Page) => Promise<void>,
) {
  test.describe.configure({ mode: 'default' })
  let page: Page
  let resetPage: () => Promise<void>
  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ viewport })
    await preparePage?.(page)
    await page.goto('/dev/components')
    await expect(page.locator('.app-nav-bar')).toBeVisible()
    await expect(page.locator('.component-gallery__specimen').last()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    resetPage = await galleryWalkReset(page)
  })
  test.afterEach(() => resetPage())
  test.afterAll(async () => page.close())
  return async (scope: GalleryFocusScope) => {
    expect(await startGalleryFocusWalk(page, scope)).toBe(true)
    return page
  }
}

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
