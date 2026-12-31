const linedSectionKeys = [
  'accepted-items',
  'augments',
  'cost-to-craft',
  'damage',
  'description',
  'enchantment-lines',
  'enchantments',
  'found-on',
  'items',
  'quests',
  'set-bonuses',
  'source-location',
  'sources',
]

export const linedSectionSelector = linedSectionKeys
  .map((key) => `.detail-card__section[data-section-key="${key}"]`)
  .join()

export const everyLinedSection = ['hover', 'pane'].flatMap((variant) =>
  linedSectionKeys.map((key) => `${variant} ${key}`),
)

export function auditDetailLines(surfaces: (HTMLElement | SVGElement)[]): {
  linedSurfaces: string[]
  issues: string[]
} {
  const nameStart = 48
  const choiceLineStart = 62
  const valueEndGutter = 36
  const tolerance = 0.5
  const widestInlineGap = 12
  const cardEdges = [
    { variant: 'pane', selector: '.resources-detail-pane', inset: 15 },
    { variant: 'hover', selector: '.hover-card', inset: 13 },
  ]
  const nameLineSelector = [
    '.ledger-header-row',
    '.ledger-row:not(.ledger-row--heading, .ledger-row--subheading)',
    '.cost-line',
    '.resources-socket-picker',
  ].join()
  const betweenLinesSelector = '.ledger-start-gutter, .cost-line__quantity, .cost-line__separator'
  const separatorSelector = '.separated-facts__separator'
  const columnSelector = '.ledger-row > *, .resources-effect-line > *'
  const valueRowSelector = '.ledger-row, .resources-socket-choice'

  interface Mark {
    text: string
    isArrow: boolean
    isSeparator: boolean
    isBorderedControl: boolean
    owner: Element
    column: Element | null
    left: number
    right: number
    top: number
    bottom: number
  }

  function glyphRect(icon: SVGSVGElement): DOMRect {
    const path = icon.querySelector('path')!
    const box = icon.getBoundingClientRect()
    const viewBox = icon.viewBox.baseVal
    const scale = box.width / viewBox.width
    const strokeWidth = parseFloat(getComputedStyle(path).strokeWidth)
    const { x, width } = path.getBBox()
    const left = box.left + (x - strokeWidth / 2 - viewBox.x) * scale
    return new DOMRect(left, box.top, (width + strokeWidth) * scale, box.height)
  }

  function drawsOwnBorder(control: Element): boolean {
    const { borderRightStyle, borderRightWidth } = getComputedStyle(control)
    return borderRightStyle !== 'none' && parseFloat(borderRightWidth) > 0
  }

  function shortenedTextEnd(owner: Element, surface: Element): number {
    for (let element = owner; element !== surface; element = element.parentElement!)
      if (getComputedStyle(element).textOverflow === 'ellipsis')
        return element.getBoundingClientRect().right
    return Infinity
  }

  function visibleMarks(surface: Element): Mark[] {
    const marks: Mark[] = []
    function addMark(text: string, owner: Element, rect: DOMRect): void {
      if (rect.width <= 1 || rect.height <= 1) return
      const { left, top, bottom } = rect
      const right = Math.min(rect.right, shortenedTextEnd(owner, surface))
      const isArrow = owner.matches('.fold-arrow')
      const isSeparator = owner.matches(separatorSelector)
      const column = owner.closest(columnSelector)
      const isBorderedControl = owner.matches('button') && drawsOwnBorder(owner)
      marks.push({
        text: text.trim(),
        isArrow,
        isSeparator,
        isBorderedControl,
        owner,
        column,
        left,
        right,
        top,
        bottom,
      })
    }
    const walker = document.createTreeWalker(
      surface,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
    )
    while (walker.nextNode()) {
      const node = walker.currentNode
      const owner = node instanceof Element ? node : node.parentElement!
      if (!owner.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
      const openMenu = owner.closest('.anchored-menu')
      if (openMenu && openMenu !== surface) continue
      const control = owner.closest('button')
      if (control && drawsOwnBorder(control)) {
        if (control === node)
          addMark(
            control.getAttribute('aria-label') ?? '',
            control,
            control.getBoundingClientRect(),
          )
        continue
      }
      if (owner === node) {
        if (owner.matches('.fold-arrow')) addMark('▾', owner, glyphRect(owner as SVGSVGElement))
        else if (owner.matches(separatorSelector))
          addMark('|', owner, owner.getBoundingClientRect())
        else if (owner.matches('.ledger-start-gutter svg'))
          addMark('mark', owner, owner.getBoundingClientRect())
        else if (owner instanceof HTMLInputElement && owner.type === 'search')
          addMark(owner.value || owner.placeholder, owner, owner.getBoundingClientRect())
      } else if (node.textContent!.trim()) {
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const rect of range.getClientRects()) addMark(node.textContent!, owner, rect)
      }
    }
    return marks
  }

  function isOnSameLine(first: Mark, second: Mark): boolean {
    const firstRow = first.column?.parentElement
    if (firstRow && first.column !== second.column && firstRow === second.column?.parentElement)
      return true
    const overlap = Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top)
    return overlap > Math.min(first.bottom - first.top, second.bottom - second.top) / 3
  }

  const issues: string[] = []
  const linedSurfaces = new Set<string>()
  for (const surface of surfaces) {
    const card = surface.closest('.detail-card')!
    const { variant, selector, inset } = cardEdges.find((edge) => card.closest(edge.selector))!
    const edges = card.closest(selector)!.getBoundingClientRect()
    const start = edges.left + inset
    const end = edges.right - inset
    const specimen = card.closest('.component-gallery__specimen')?.querySelector('h3')?.textContent
    const surfaceName = `${variant} ${surface.getAttribute('data-section-key') ?? 'open list'}`
    function report(mark: Mark, problem: string): void {
      issues.push(`${specimen ?? 'Item'}, ${surfaceName}: "${mark.text}" ${problem}`)
    }

    const priceSelector = '.resources-source-item-row > .cost-line-list'
    for (const price of surface.querySelectorAll(priceSelector)) {
      const box = price.getBoundingClientRect()
      if (
        box.width &&
        (Math.abs(box.left - start) > tolerance || Math.abs(box.right - end) > tolerance)
      )
        issues.push(`${specimen}, ${surfaceName}: price grid leaves the row edges`)
    }
    const marks = visibleMarks(surface).filter((mark) => !mark.owner.closest(priceSelector))
    const isBetweenLines = (mark: Mark): boolean => !!mark.owner.closest(betweenLinesSelector)
    for (const mark of marks.filter(isBetweenLines))
      if (mark.left < start - inset || mark.right > start + nameStart + tolerance)
        report(mark, `leaves the marks column at ${(mark.left - start).toFixed(2)}`)

    const ledger = surface.matches('.resources-socket-picker')
      ? surface.previousElementSibling
      : surface
    const inlineLayout = ledger?.querySelector(
      '[data-column-layout]:not([data-column-layout="stacked"])',
    )
    const inlineType = inlineLayout?.querySelector('.resources-effect-type')
    let typeStart = inlineType?.getBoundingClientRect().left
    const linedMarks = marks.filter((mark) => !isBetweenLines(mark))
    for (const mark of linedMarks) {
      const isInlineType = inlineLayout && mark.owner.matches('.resources-effect-type')
      if (isInlineType) {
        typeStart ??= mark.left
        if (Math.abs(mark.left - typeStart) > tolerance)
          report(
            mark,
            `type starts at ${(mark.left - start).toFixed(2)} instead of ${(typeStart - start).toFixed(2)}`,
          )
      }
      if (mark.isBorderedControl) {
        const spaceAfterControl = end - mark.right
        if (Math.abs(spaceAfterControl) > tolerance)
          report(mark, `ends ${spaceAfterControl.toFixed(2)} before the end line`)
        continue
      }
      const line = linedMarks
        .filter((other) => other === mark || isOnSameLine(mark, other))
        .sort((left, right) => left.left - right.left)
      const runs: Mark[][] = []
      let runEnd = -Infinity
      for (const next of line) {
        if (next.left - runEnd > widestInlineGap) runs.push([])
        runs.at(-1)!.push(next)
        runEnd = Math.max(runEnd, next.right)
      }
      const run = runs.find((candidate) => candidate.includes(mark))!
      if (mark.isSeparator) {
        const facts = run.filter((other) => !other.isArrow)
        if (facts[0] === mark || facts.at(-1) === mark) report(mark, 'has no fact on one side')
        continue
      }
      const spaceAfterRun = end - Math.max(...run.map((other) => other.right))
      const isRunAtEndLine = Math.abs(spaceAfterRun) <= tolerance
      const isRightAligned = getComputedStyle(mark.owner).textAlign === 'right'
      if (line[0] === mark) {
        linedSurfaces.add(surfaceName)
        const expectedStart = mark.owner.closest(
          '[data-row-key*="/effect-"], [data-row-key*="/set-"], .resources-effect-line',
        )
          ? choiceLineStart
          : mark.owner.closest(nameLineSelector)
            ? nameStart
            : 0
        const startsAt = mark.left - start
        if (isRightAligned ? !isRunAtEndLine : Math.abs(startsAt - expectedStart) > tolerance)
          report(mark, `starts at ${startsAt.toFixed(2)} instead of ${expectedStart}`)
      }
      const isLastText =
        line.filter((other) => !other.isArrow && !other.isSeparator).at(-1) === mark
      const isColumnHeading = !!mark.owner.closest('.ledger-header-row')
      if (run === runs[0] || isColumnHeading || isInlineType || !(mark.isArrow || isLastText))
        continue
      const isRunAtValueLine = Math.abs(spaceAfterRun - valueEndGutter) <= tolerance
      if (!isRunAtEndLine && !(isRunAtValueLine && mark.owner.closest(valueRowSelector)))
        report(mark, `ends ${spaceAfterRun.toFixed(2)} before the end line`)
    }
  }
  return { linedSurfaces: [...linedSurfaces].sort(), issues }
}

export function auditDetailOverflow(card: Element): string[] {
  const tolerance = 0.5
  const issues: string[] = []
  function reportSidewaysScroll(element: Element): void {
    const isScrollable =
      element === document.documentElement ||
      /auto|scroll/.test(getComputedStyle(element).overflowX)
    const hiddenWidth = element.scrollWidth - element.clientWidth
    if (isScrollable && hiddenWidth > 0)
      issues.push(`${element.className || 'html'} scrolls sideways by ${hiddenWidth}`)
  }
  for (let element: Element | null = card; element; element = element.parentElement)
    reportSidewaysScroll(element)
  const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    const owner = node instanceof Element ? node : node.parentElement!
    if (!owner.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue
    if (owner === node) {
      reportSidewaysScroll(owner)
      continue
    }
    if (!node.textContent!.trim()) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    const rects = [...range.getClientRects()].filter((rect) => rect.width > 0)
    if (rects.length === 0) continue
    const left = Math.min(...rects.map((rect) => rect.left))
    const right = Math.max(...rects.map((rect) => rect.right))
    for (let clip: Element | null = owner; clip; clip = clip.parentElement) {
      const { overflowX, textOverflow } = getComputedStyle(clip)
      if (overflowX === 'visible') continue
      const isShortenedPlaceName =
        textOverflow === 'ellipsis' && clip.closest('.resources-item-source-title') !== null
      if (isShortenedPlaceName) break
      const bounds = clip.getBoundingClientRect()
      if (left < bounds.left - tolerance || right > bounds.right + tolerance)
        issues.push(`"${node.textContent}" is clipped by ${clip.className || 'html'}`)
    }
  }
  return issues
}
