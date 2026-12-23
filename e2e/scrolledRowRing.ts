import { expect, type Locator } from '@playwright/test'

export async function expectWholeRowRing(row: Locator, scrollerSelector: string): Promise<void> {
  const { ring, innerRing, text, scroller } = await row.evaluate((element, selector) => {
    const bounds = element.getBoundingClientRect()
    const pseudo = getComputedStyle(element, '::after')
    const style = getComputedStyle(element)
    const hasProxy = pseudo.content !== 'none'
    const outline = Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset)
    const inset = (side: 'left' | 'top' | 'right' | 'bottom'): number =>
      hasProxy ? Number.parseFloat(pseudo[side]) : -outline
    const scroller = element.closest(selector)!
    const visible = scroller.getBoundingClientRect()
    const ring = {
      left: bounds.left + inset('left'),
      top: bounds.top + inset('top'),
      right: bounds.right - inset('right'),
      bottom: bounds.bottom - inset('bottom'),
    }
    const ringWidth = Number.parseFloat(hasProxy ? pseudo.borderTopWidth : style.outlineWidth)
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const text: DOMRect[] = []
    while (walker.nextNode()) {
      const range = document.createRange()
      range.selectNodeContents(walker.currentNode)
      text.push(...[...range.getClientRects()].filter((rect) => rect.width > 0))
    }
    return {
      ring,
      innerRing: {
        left: ring.left + ringWidth,
        top: ring.top + ringWidth,
        right: ring.right - ringWidth,
        bottom: ring.bottom - ringWidth,
      },
      text: {
        left: Math.min(...text.map((rect) => rect.left)),
        top: Math.min(...text.map((rect) => rect.top)),
        right: Math.max(...text.map((rect) => rect.right)),
        bottom: Math.max(...text.map((rect) => rect.bottom)),
      },
      scroller: {
        left: visible.left + scroller.clientLeft,
        top: visible.top + scroller.clientTop,
        right: visible.left + scroller.clientLeft + scroller.clientWidth,
        bottom: visible.top + scroller.clientTop + scroller.clientHeight,
      },
    }
  }, scrollerSelector)
  expect(ring.left).toBeGreaterThanOrEqual(scroller.left)
  expect(ring.top).toBeGreaterThanOrEqual(scroller.top)
  expect(ring.right).toBeLessThanOrEqual(scroller.right)
  expect(ring.bottom).toBeLessThanOrEqual(scroller.bottom)
  expect(text.left).toBeGreaterThan(innerRing.left)
  expect(text.top).toBeGreaterThan(innerRing.top)
  expect(text.right).toBeLessThan(innerRing.right)
  expect(text.bottom).toBeLessThan(innerRing.bottom)
}
