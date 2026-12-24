import { expect, type Locator } from '@playwright/test'

export interface SeparatorSweep {
  drawnCount: number
  wrappedCount: number
  strays: string[]
}

export async function sweepSeparators(
  frame: Locator,
  widthsPx: { minimum: number; maximum: number; step?: number },
): Promise<SeparatorSweep> {
  await expect(frame.locator('.separated-facts').first()).toBeVisible()
  return frame.evaluate((element, { minimum, maximum, step = 1 }) => {
    const frame = element as HTMLElement
    const sweep = { drawnCount: 0, wrappedCount: 0, strays: [] as string[] }

    function factRectsOf(facts: Element): DOMRect[] {
      const rects: DOMRect[] = []
      const walker = document.createTreeWalker(facts, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const text = walker.currentNode
        if (text.parentElement!.closest('.separated-facts__separator')) continue
        const range = document.createRange()
        range.selectNodeContents(text)
        rects.push(...range.getClientRects())
      }
      for (const icon of facts.querySelectorAll('svg')) rects.push(icon.getBoundingClientRect())
      return rects.filter((rect) => rect.width > 0)
    }

    for (let widthPx = minimum; widthPx <= maximum; widthPx += step) {
      frame.style.width = `${widthPx}px`
      for (const facts of frame.querySelectorAll('.separated-facts')) {
        const factRects = factRectsOf(facts)
        for (const separator of facts.querySelectorAll('.separated-facts__separator')) {
          const boxes = [...separator.getClientRects()].filter((box) => box.width > 0)
          if (boxes.length === 0) sweep.wrappedCount++
          for (const box of boxes) {
            sweep.drawnCount++
            const middle = (box.top + box.bottom) / 2
            const row = factRects.filter((rect) => rect.top < middle && rect.bottom > middle)
            const hasFactBefore = row.some((rect) => Math.abs(rect.right - box.left) < 4)
            const hasFactAfter = row.some((rect) => Math.abs(rect.left - box.right) < 4)
            if (!hasFactBefore || !hasFactAfter)
              sweep.strays.push(
                `${facts.textContent} at ${widthPx}px: a line ${hasFactBefore ? 'ends' : 'starts'} a row`,
              )
          }
        }
      }
    }
    frame.style.width = ''
    return sweep
  }, widthsPx)
}
