import { expect, test } from '@playwright/test'
import capturedArmor from '../src/features/resources/queries/fixtures/item-beholder-plate-armor.json' with { type: 'json' }
import capturedRing from '../src/features/resources/queries/fixtures/item-adversion.json' with { type: 'json' }
import capturedSet from '../src/features/resources/queries/fixtures/set-adherent-of-the-mists-set-heroic.json' with { type: 'json' }
import capturedPricedItem from '../src/features/resources/queries/fixtures/item-shining-reliquary-longsword.json' with { type: 'json' }
import capturedVendor from '../src/features/resources/queries/fixtures/vendor-steps-obliss.json' with { type: 'json' }

const focusedRoutes = [
  '/',
  '/resources/items',
  '/resources/items/test-633',
  '/settings',
  '/gear',
  '/build-plan',
  '/dev/components',
]
const viewportWidths = [1440, 375]
const clearanceMeasurementTolerance = 0.1

function captureRestGeometry(): void {
  const restGeometry = new WeakMap<
    HTMLElement,
    {
      width: number
      height: number
      radii: string[]
      sibling: Element | null
      siblingLeft: number
      siblingTop: number
      scrollableParent: HTMLElement | null
      parentScrollLeft: number
      parentScrollTop: number
    }
  >()
  const focusableElements = document.querySelectorAll<HTMLElement>(
    'a[href], button, input, select, textarea, [tabindex], .app-content',
  )
  for (const element of focusableElements) {
    const bounds = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    const nextElement = element.nextElementSibling
    const isParentSibling =
      !nextElement || nextElement.classList.contains('focus-ring-proxy--sibling')
    const parent = element.parentElement
    const sibling = isParentSibling ? (parent?.nextElementSibling ?? null) : nextElement
    const parentStyle = parent ? getComputedStyle(parent) : null
    const scrollableParent =
      isParentSibling &&
      sibling &&
      parentStyle &&
      /(auto|scroll)/.test(`${parentStyle.overflowX} ${parentStyle.overflowY}`)
        ? parent
        : null
    const siblingBounds = sibling?.getBoundingClientRect()
    restGeometry.set(element, {
      width: bounds.width,
      height: bounds.height,
      radii: [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
      ],
      sibling,
      siblingLeft: siblingBounds ? siblingBounds.left - bounds.left : 0,
      siblingTop: siblingBounds ? siblingBounds.top - bounds.top : 0,
      scrollableParent,
      parentScrollLeft: scrollableParent?.scrollLeft ?? 0,
      parentScrollTop: scrollableParent?.scrollTop ?? 0,
    })
  }
  ;(
    window as typeof window & { focusRingRestGeometry?: typeof restGeometry }
  ).focusRingRestGeometry = restGeometry
}

function auditFocusedRing(clearanceMeasurementTolerance: number): {
  stop: string
  stopPath: string
  issues: string[]
  opticalExclusion: string | null
  horizontalExclusion: string | null
  hasOpticalAudit: boolean
  hasVerticalCenteringCheck: boolean
  hasHorizontalCenteringCheck: boolean
  focusedBandGaps: { left: number; top: number; right: number; bottom: number } | null
} {
  const focusedElement = document.activeElement as HTMLElement
  if (focusedElement === document.body) {
    return {
      stop: 'document.body',
      stopPath: 'body',
      issues: [],
      opticalExclusion: 'document body has no text stop',
      horizontalExclusion: 'document body has no text stop',
      hasOpticalAudit: false,
      hasVerticalCenteringCheck: false,
      hasHorizontalCenteringCheck: false,
      focusedBandGaps: null,
    }
  }
  const stopPath: number[] = []
  for (let element = focusedElement; element.parentElement; element = element.parentElement) {
    stopPath.unshift(Array.from(element.parentElement.children).indexOf(element))
  }
  const issues: string[] = []
  let opticalExclusion: string | null = null
  let horizontalExclusion: string | null = null
  let hasOpticalAudit = false
  let hasVerticalCenteringCheck = false
  let hasHorizontalCenteringCheck = false
  let focusedBandGaps: { left: number; top: number; right: number; bottom: number } | null = null
  const bounds = focusedElement.getBoundingClientRect()
  const style = getComputedStyle(focusedElement)
  const restGeometry = (
    window as typeof window & { focusRingRestGeometry?: WeakMap<HTMLElement, unknown> }
  ).focusRingRestGeometry?.get(focusedElement) as
    | {
        width: number
        height: number
        radii: string[]
        sibling: Element | null
        siblingLeft: number
        siblingTop: number
        scrollableParent: HTMLElement | null
        parentScrollLeft: number
        parentScrollTop: number
      }
    | undefined
  if (!restGeometry) {
    issues.push('missing rest geometry')
  } else {
    if (Math.abs(bounds.width - restGeometry.width) > 0.5) {
      issues.push(
        `width changed on focus (${restGeometry.width.toFixed(1)} to ${bounds.width.toFixed(1)})`,
      )
    }
    if (Math.abs(bounds.height - restGeometry.height) > 0.5) {
      issues.push(
        `height changed on focus (${restGeometry.height.toFixed(1)} to ${bounds.height.toFixed(1)})`,
      )
    }
    const radii = [
      style.borderTopLeftRadius,
      style.borderTopRightRadius,
      style.borderBottomRightRadius,
      style.borderBottomLeftRadius,
    ]
    if (radii.some((radius, index) => radius !== restGeometry.radii[index])) {
      issues.push('shape changed on focus')
    }
    const hasParentScrolled =
      restGeometry.scrollableParent !== null &&
      (restGeometry.scrollableParent.scrollLeft !== restGeometry.parentScrollLeft ||
        restGeometry.scrollableParent.scrollTop !== restGeometry.parentScrollTop)
    if (restGeometry.sibling?.isConnected && !hasParentScrolled) {
      const siblingBounds = restGeometry.sibling.getBoundingClientRect()
      if (
        Math.abs(siblingBounds.left - bounds.left - restGeometry.siblingLeft) > 0.5 ||
        Math.abs(siblingBounds.top - bounds.top - restGeometry.siblingTop) > 0.5
      ) {
        issues.push('next sibling moved on focus')
      }
    }
  }

  const nextProxy = focusedElement.nextElementSibling
  const parentProxy = focusedElement.parentElement
  const ringTarget = nextProxy?.classList.contains('focus-ring-proxy--sibling')
    ? (nextProxy as HTMLElement)
    : parentProxy?.classList.contains('focus-ring-proxy')
      ? parentProxy
      : ((focusedElement.closest('.search-well') as HTMLElement | null) ?? focusedElement)
  const targetStyle = getComputedStyle(ringTarget)
  const pseudoStyle = getComputedStyle(ringTarget, '::after')
  const targetBounds = ringTarget.getBoundingClientRect()
  const isVisibleColor = (color: string): boolean =>
    !['transparent', 'rgba(0, 0, 0, 0)'].includes(color)
  const hasVisibleOutline = (outlineStyle: CSSStyleDeclaration): boolean =>
    outlineStyle.outlineStyle !== 'none' &&
    Number.parseFloat(outlineStyle.outlineWidth) > 0 &&
    isVisibleColor(outlineStyle.outlineColor)
  const hasVisibleProxyBorder = (borderStyle: CSSStyleDeclaration): boolean =>
    borderStyle.borderLeftStyle !== 'none' &&
    Number.parseFloat(borderStyle.borderLeftWidth) > 0 &&
    isVisibleColor(borderStyle.borderLeftColor)
  if (
    targetStyle.display === 'none' ||
    targetStyle.visibility === 'hidden' ||
    Number.parseFloat(targetStyle.opacity) === 0
  ) {
    issues.push('hidden')
  }
  const isPseudoVisible =
    pseudoStyle.content !== 'none' &&
    pseudoStyle.content !== 'normal' &&
    pseudoStyle.borderLeftStyle === 'solid' &&
    Number.parseFloat(pseudoStyle.borderLeftWidth) >= 2 &&
    isVisibleColor(pseudoStyle.borderLeftColor)
  const isNativeVisible =
    targetStyle.outlineStyle === 'solid' &&
    Number.parseFloat(targetStyle.outlineWidth) >= 2 &&
    isVisibleColor(targetStyle.outlineColor)
  if (!isNativeVisible && !isPseudoVisible) {
    issues.push('invisible')
  }
  if (ringTarget !== focusedElement && hasVisibleOutline(style)) {
    issues.push('second ring on focused element')
  }

  const ringCandidates = document.querySelectorAll<HTMLElement>(
    '.focus-ring-proxy, .search-well, a[href], button, input, select, textarea, [tabindex]',
  )
  for (const candidate of ringCandidates) {
    if (candidate === ringTarget || candidate === focusedElement) continue
    const isPinnedAnchor =
      candidate.hasAttribute('data-hover-card-pinned') ||
      candidate.querySelector('[data-hover-card-pinned]') !== null ||
      (candidate.classList.contains('focus-ring-proxy--sibling') &&
        candidate.previousElementSibling?.hasAttribute('data-hover-card-pinned'))
    if (isPinnedAnchor) continue
    if (hasVisibleOutline(getComputedStyle(candidate))) {
      issues.push(`ring on unfocused ${candidate.tagName}.${candidate.className}`)
    }
    if (candidate.classList.contains('focus-ring-proxy')) {
      const candidatePseudoStyle = getComputedStyle(candidate, '::after')
      if (hasVisibleOutline(candidatePseudoStyle) || hasVisibleProxyBorder(candidatePseudoStyle)) {
        issues.push(`proxy ring on unfocused ${candidate.tagName}.${candidate.className}`)
      }
    }
  }

  if (isNativeVisible || isPseudoVisible) {
    const ringWidth = isPseudoVisible
      ? Number.parseFloat(pseudoStyle.borderLeftWidth)
      : Number.parseFloat(targetStyle.outlineWidth)
    const targetPaddingBounds = {
      left: targetBounds.left + Number.parseFloat(targetStyle.borderLeftWidth),
      top: targetBounds.top + Number.parseFloat(targetStyle.borderTopWidth),
      right: targetBounds.right - Number.parseFloat(targetStyle.borderRightWidth),
      bottom: targetBounds.bottom - Number.parseFloat(targetStyle.borderBottomWidth),
    }
    const ringOuter = isPseudoVisible
      ? {
          left: targetPaddingBounds.left + Number.parseFloat(pseudoStyle.left),
          top: targetPaddingBounds.top + Number.parseFloat(pseudoStyle.top),
          right: targetPaddingBounds.right - Number.parseFloat(pseudoStyle.right),
          bottom: targetPaddingBounds.bottom - Number.parseFloat(pseudoStyle.bottom),
        }
      : {
          left: targetBounds.left - Number.parseFloat(targetStyle.outlineOffset) - ringWidth,
          top: targetBounds.top - Number.parseFloat(targetStyle.outlineOffset) - ringWidth,
          right: targetBounds.right + Number.parseFloat(targetStyle.outlineOffset) + ringWidth,
          bottom: targetBounds.bottom + Number.parseFloat(targetStyle.outlineOffset) + ringWidth,
        }
    const ringInner = {
      left: ringOuter.left + ringWidth,
      top: ringOuter.top + ringWidth,
      right: ringOuter.right - ringWidth,
      bottom: ringOuter.bottom - ringWidth,
    }
    if (
      ringTarget !== focusedElement &&
      (ringOuter.left > bounds.left + 0.5 ||
        ringOuter.top > bounds.top + 0.5 ||
        ringOuter.right < bounds.right - 0.5 ||
        ringOuter.bottom < bounds.bottom - 0.5)
    ) {
      issues.push('ring does not contain focused element')
    }
    if (
      ringOuter.left < -0.5 ||
      ringOuter.top < -0.5 ||
      ringOuter.right > window.innerWidth + 0.5 ||
      ringOuter.bottom > window.innerHeight + 0.5
    ) {
      issues.push('clipped by viewport')
    }
    const cornerStyle = isPseudoVisible ? pseudoStyle : targetStyle
    const rootStyle = getComputedStyle(document.documentElement)
    const scaleRadii = ['--radius-xs', '--radius-sm', '--radius-md', '--radius-lg'].map((token) =>
      Number.parseFloat(rootStyle.getPropertyValue(token)),
    )
    const drawnRadii = [
      cornerStyle.borderTopLeftRadius,
      cornerStyle.borderTopRightRadius,
      cornerStyle.borderBottomRightRadius,
      cornerStyle.borderBottomLeftRadius,
    ].map((radius) => {
      const elementRadius = Number.parseFloat(radius)
      return isNativeVisible
        ? Math.max(0, elementRadius + Number.parseFloat(targetStyle.outlineOffset))
        : elementRadius
    })
    if (
      drawnRadii.some(
        (radius) =>
          !Number.isFinite(radius) ||
          !scaleRadii.some((scaleRadius) => Math.abs(radius - scaleRadius) < 0.5),
      )
    ) {
      issues.push(
        `off-scale ring corner (${drawnRadii.map((radius) => radius.toFixed(1)).join('/')}px)`,
      )
    }
    if (ringWidth < 2) issues.push('thin')
    for (
      let ancestor: Element | null = isPseudoVisible ? ringTarget : ringTarget.parentElement;
      ancestor;
      ancestor = ancestor.parentElement
    ) {
      const ancestorStyle = getComputedStyle(ancestor)
      const isPseudoRingOwner = ancestor === ringTarget
      const hasHorizontalClip = ancestorStyle.overflowX !== 'visible'
      const hasVerticalClip = ancestorStyle.overflowY !== 'visible'
      if (!hasHorizontalClip && !hasVerticalClip) continue
      const ancestorBounds = ancestor.getBoundingClientRect()
      const clip = isPseudoRingOwner
        ? targetPaddingBounds
        : {
            left: ancestorBounds.left + ancestor.clientLeft,
            top: ancestorBounds.top + ancestor.clientTop,
            right: ancestorBounds.left + ancestor.clientLeft + ancestor.clientWidth,
            bottom: ancestorBounds.top + ancestor.clientTop + ancestor.clientHeight,
          }
      const clipTolerance = isPseudoRingOwner ? 0 : 0.5
      if (
        (hasHorizontalClip &&
          (ringOuter.left < clip.left - clipTolerance ||
            ringOuter.right > clip.right + clipTolerance)) ||
        (hasVerticalClip &&
          (ringOuter.top < clip.top - clipTolerance ||
            ringOuter.bottom > clip.bottom + clipTolerance))
      ) {
        issues.push(`clipped by ${ancestor.className || ancestor.tagName}`)
        break
      }
    }
    const minimumClearance = Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--focus-ring-text-clearance'),
    )
    if (!Number.isFinite(minimumClearance)) issues.push('missing text clearance token')
    const minimumNeighbourClearance = Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        '--focus-ring-neighbour-clearance',
      ),
    )
    if (!Number.isFinite(minimumNeighbourClearance)) {
      issues.push('missing neighbouring text clearance token')
    }
    const canvasContext = document.createElement('canvas').getContext('2d')!
    const rejectedCanvasFontSentinel = '1px serif'
    type TextInkBounds = DOMRect & { baseline: number }
    const inkBoundsForText = (
      textNode: Text,
      start: number,
      end: number,
      isOwnText: boolean,
    ): TextInkBounds[] => {
      const textElement = textNode.parentElement
      if (!textElement) return []
      const textStyle = getComputedStyle(textElement)
      if (
        textStyle.display === 'none' ||
        textStyle.visibility !== 'visible' ||
        Number.parseFloat(textStyle.opacity) === 0
      ) {
        return []
      }
      const textRange = document.createRange()
      textRange.setStart(textNode, start)
      textRange.setEnd(textNode, end)
      const lineBoundsList = Array.from(textRange.getClientRects())
      if (
        !isOwnText &&
        lineBoundsList.every(
          (lineBounds) =>
            lineBounds.right < ringOuter.left - minimumNeighbourClearance - 20 ||
            lineBounds.left > ringOuter.right + minimumNeighbourClearance + 20 ||
            lineBounds.bottom < ringOuter.top - minimumNeighbourClearance - 20 ||
            lineBounds.top > ringOuter.bottom + minimumNeighbourClearance + 20,
        )
      ) {
        return []
      }
      const text = textNode.data.slice(start, end)
      const scaledLength = (length: string, scale: number): string =>
        length === 'normal' ? length : `${Number.parseFloat(length) * scale}px`
      const measuredAtScale = (scale: number): TextMetrics => {
        const canvasFontVariant = textStyle.fontVariantCaps === 'small-caps' ? 'small-caps' : ''
        const requestedFont = `${textStyle.fontStyle} ${canvasFontVariant} ${textStyle.fontWeight} ${scaledLength(textStyle.fontSize, scale)} ${textStyle.fontFamily}`
        canvasContext.font = rejectedCanvasFontSentinel
        canvasContext.font = requestedFont
        if (canvasContext.font === rejectedCanvasFontSentinel) {
          issues.push(`canvas rejected the font of "${text}" (${requestedFont})`)
        }
        canvasContext.letterSpacing = scaledLength(textStyle.letterSpacing, scale)
        return canvasContext.measureText(text)
      }
      const layoutMetrics = measuredAtScale(1)
      const glyphOutlineScale = 64
      const outlineMetrics = measuredAtScale(glyphOutlineScale)
      const glyphOutline = {
        left: outlineMetrics.actualBoundingBoxLeft / glyphOutlineScale,
        right: outlineMetrics.actualBoundingBoxRight / glyphOutlineScale,
        ascent: outlineMetrics.actualBoundingBoxAscent / glyphOutlineScale,
        descent: outlineMetrics.actualBoundingBoxDescent / glyphOutlineScale,
        advance: outlineMetrics.width / glyphOutlineScale,
      }
      return lineBoundsList.flatMap((lineBounds) => {
        const fontHeight =
          layoutMetrics.fontBoundingBoxAscent + layoutMetrics.fontBoundingBoxDescent
        const baseline =
          lineBounds.top +
          (lineBounds.height - fontHeight) / 2 +
          layoutMetrics.fontBoundingBoxAscent
        const inkBounds = {
          left: lineBoundsList.length === 1 ? lineBounds.left - glyphOutline.left : lineBounds.left,
          top: baseline - glyphOutline.ascent,
          right:
            lineBoundsList.length === 1
              ? lineBounds.right - glyphOutline.advance + glyphOutline.right
              : lineBounds.right,
          bottom: baseline + Math.max(0, glyphOutline.descent),
        }
        inkBounds.left = Math.max(inkBounds.left, 0)
        inkBounds.top = Math.max(inkBounds.top, 0)
        inkBounds.right = Math.min(inkBounds.right, window.innerWidth)
        inkBounds.bottom = Math.min(inkBounds.bottom, window.innerHeight)
        for (
          let ancestor: Element | null = textElement;
          ancestor;
          ancestor = ancestor.parentElement
        ) {
          const ancestorStyle = getComputedStyle(ancestor)
          if (
            ancestorStyle.display === 'none' ||
            ancestorStyle.visibility !== 'visible' ||
            Number.parseFloat(ancestorStyle.opacity) === 0
          ) {
            return []
          }
          const ancestorBounds = ancestor.getBoundingClientRect()
          if (
            ancestorStyle.display !== 'inline' &&
            /(hidden|clip|auto|scroll)/.test(ancestorStyle.overflowX)
          ) {
            inkBounds.left = Math.max(inkBounds.left, ancestorBounds.left + ancestor.clientLeft)
            inkBounds.right = Math.min(
              inkBounds.right,
              ancestorBounds.left + ancestor.clientLeft + ancestor.clientWidth,
            )
          }
          if (
            ancestorStyle.display !== 'inline' &&
            /(hidden|clip|auto|scroll)/.test(ancestorStyle.overflowY)
          ) {
            inkBounds.top = Math.max(inkBounds.top, ancestorBounds.top + ancestor.clientTop)
            inkBounds.bottom = Math.min(
              inkBounds.bottom,
              ancestorBounds.top + ancestor.clientTop + ancestor.clientHeight,
            )
          }
        }
        return inkBounds.left < inkBounds.right && inkBounds.top < inkBounds.bottom
          ? [
              Object.assign(
                new DOMRect(
                  inkBounds.left,
                  inkBounds.top,
                  inkBounds.right - inkBounds.left,
                  inkBounds.bottom - inkBounds.top,
                ),
                { baseline },
              ),
            ]
          : []
      })
    }
    const nearbyInk: { bounds: DOMRect; text: string; element: HTMLElement }[] = []
    const focusedInkBounds: TextInkBounds[] = []
    const allTextNodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (allTextNodes.nextNode()) {
      const textNode = allTextNodes.currentNode as Text
      const textElement = textNode.parentElement
      if (!textElement || textElement.closest('script, style, .sr-only')) continue
      const isFocusedText = focusedElement.contains(textNode)
      const isSameControlText =
        isFocusedText || (ringTarget.contains(focusedElement) && ringTarget.contains(textNode))
      for (const word of textNode.data.matchAll(/\S+/g)) {
        const wordStart = word.index
        const wordInkBounds = inkBoundsForText(
          textNode,
          wordStart,
          wordStart + word[0].length,
          isSameControlText,
        )
        if (isFocusedText) {
          focusedInkBounds.push(...wordInkBounds)
        } else if (!isSameControlText) {
          nearbyInk.push(
            ...wordInkBounds.map((bounds) => ({ bounds, text: word[0], element: textElement })),
          )
        }
      }
    }
    if (Number.isFinite(minimumNeighbourClearance)) {
      for (const { bounds: inkBounds, text, element } of nearbyInk) {
        const horizontalDistance = Math.max(
          ringOuter.left - inkBounds.right,
          inkBounds.left - ringOuter.right,
          0,
        )
        const verticalDistance = Math.max(
          ringOuter.top - inkBounds.bottom,
          inkBounds.top - ringOuter.bottom,
          0,
        )
        const isInsideRing =
          inkBounds.left >= ringInner.left &&
          inkBounds.right <= ringInner.right &&
          inkBounds.top >= ringInner.top &&
          inkBounds.bottom <= ringInner.bottom
        let distanceFromRing = isInsideRing
          ? Math.min(
              inkBounds.left - ringInner.left,
              ringInner.right - inkBounds.right,
              inkBounds.top - ringInner.top,
              ringInner.bottom - inkBounds.bottom,
            )
          : Math.hypot(horizontalDistance, verticalDistance)
        let visibleRingBands = [
          {
            left: ringOuter.left,
            top: ringOuter.top,
            right: ringOuter.right,
            bottom: ringInner.top,
          },
          {
            left: ringOuter.left,
            top: ringInner.bottom,
            right: ringOuter.right,
            bottom: ringOuter.bottom,
          },
          {
            left: ringOuter.left,
            top: ringInner.top,
            right: ringInner.left,
            bottom: ringInner.bottom,
          },
          {
            left: ringInner.right,
            top: ringInner.top,
            right: ringOuter.right,
            bottom: ringInner.bottom,
          },
        ]
        let hasCover = false
        for (let cover: HTMLElement | null = element; cover; cover = cover.parentElement) {
          const coverStyle = getComputedStyle(cover)
          const background = coverStyle.backgroundColor
          const alpha = background.includes('/')
            ? background.slice(background.lastIndexOf('/') + 1, -1).trim()
            : background.startsWith('rgba(')
              ? background.slice(background.lastIndexOf(',') + 1, -1).trim()
              : background === 'transparent'
                ? '0'
                : '1'
          if (
            !['1', '100%'].includes(alpha) ||
            coverStyle.position === 'static' ||
            ringTarget.contains(cover) ||
            !(ringTarget.compareDocumentPosition(cover) & Node.DOCUMENT_POSITION_FOLLOWING)
          )
            continue
          const coverBounds = cover.getBoundingClientRect()
          if (
            Math.min(coverBounds.right, bounds.right) - Math.max(coverBounds.left, bounds.left) <=
              0.5 ||
            Math.min(coverBounds.bottom, bounds.bottom) - Math.max(coverBounds.top, bounds.top) <=
              0.5
          )
            continue
          let commonAncestor: Element | null = ringTarget.parentElement
          while (commonAncestor && !commonAncestor.contains(cover))
            commonAncestor = commonAncestor.parentElement
          let hasStackingOverride = false
          for (const branch of [ringTarget, cover]) {
            for (
              let ancestor: Element | null = branch;
              ancestor && ancestor !== commonAncestor;
              ancestor = ancestor.parentElement
            ) {
              if (getComputedStyle(ancestor).zIndex !== 'auto') hasStackingOverride = true
            }
          }
          if (hasStackingOverride) continue
          hasCover = true
          visibleRingBands = visibleRingBands.flatMap((band) => {
            const overlap = {
              left: Math.max(band.left, coverBounds.left),
              top: Math.max(band.top, coverBounds.top),
              right: Math.min(band.right, coverBounds.right),
              bottom: Math.min(band.bottom, coverBounds.bottom),
            }
            if (overlap.left >= overlap.right || overlap.top >= overlap.bottom) return [band]
            return [
              { ...band, bottom: overlap.top },
              { ...band, top: overlap.bottom },
              { left: band.left, top: overlap.top, right: overlap.left, bottom: overlap.bottom },
              { left: overlap.right, top: overlap.top, right: band.right, bottom: overlap.bottom },
            ].filter(
              (remainder) => remainder.left < remainder.right && remainder.top < remainder.bottom,
            )
          })
        }
        if (hasCover) {
          distanceFromRing = Math.min(
            ...visibleRingBands.map((band) =>
              Math.hypot(
                Math.max(band.left - inkBounds.right, inkBounds.left - band.right, 0),
                Math.max(band.top - inkBounds.bottom, inkBounds.top - band.bottom, 0),
              ),
            ),
          )
        }
        if (distanceFromRing < minimumNeighbourClearance - clearanceMeasurementTolerance) {
          issues.push(`too close to neighbouring text "${text}" (${distanceFromRing.toFixed(1)}px)`)
          break
        }
      }
    }
    if (focusedElement.matches('input, select, textarea, [contenteditable="true"]')) {
      opticalExclusion = 'native editable text has no DOM text ink'
    } else if (focusedElement.matches('.app-content')) {
      opticalExclusion = 'scroll region ring surrounds the entire page'
    } else if (focusedInkBounds.length === 0) {
      opticalExclusion = 'control has no visible text ink'
    } else if (
      Math.max(...focusedInkBounds.map((inkBounds) => inkBounds.top)) -
        Math.min(...focusedInkBounds.map((inkBounds) => inkBounds.top)) >
      (Number.parseFloat(getComputedStyle(focusedElement).lineHeight) ||
        Number.parseFloat(getComputedStyle(focusedElement).fontSize) * 1.2) *
        0.6
    ) {
      opticalExclusion = 'text occupies multiple baselines'
    } else {
      hasOpticalAudit = true
      const letteringBand = {
        left: Math.min(...focusedInkBounds.map((inkBounds) => inkBounds.left)),
        top: Math.min(...focusedInkBounds.map((inkBounds) => inkBounds.top)),
        right: Math.max(...focusedInkBounds.map((inkBounds) => inkBounds.right)),
        bottom: Math.max(...focusedInkBounds.map((inkBounds) => inkBounds.baseline)),
      }
      const topGap = letteringBand.top - ringInner.top
      const bottomGap = ringInner.bottom - letteringBand.bottom
      const leftGap = letteringBand.left - ringInner.left
      const rightGap = ringInner.right - letteringBand.right
      focusedBandGaps = { left: leftGap, top: topGap, right: rightGap, bottom: bottomGap }
      const verticalImbalance = Math.abs(topGap - bottomGap)
      const focusedStyle = getComputedStyle(focusedElement)
      const isFlexOrGrid = /flex|grid/.test(focusedStyle.display)
      const isContentCentred = isFlexOrGrid
        ? focusedStyle.justifyContent === 'center'
        : focusedStyle.textAlign === 'center'
      hasVerticalCenteringCheck = topGap <= 8 && bottomGap <= 8
      hasHorizontalCenteringCheck = isContentCentred && leftGap <= 8 && rightGap <= 8
      const hasLeadingGraphic =
        isFlexOrGrid &&
        !isContentCentred &&
        focusedElement.firstElementChild !== null &&
        focusedElement.firstElementChild.textContent?.trim() === ''
      if (hasVerticalCenteringCheck && verticalImbalance > 1) {
        issues.push(
          `text ink off centre vertically (above ${topGap.toFixed(1)}px, below ${bottomGap.toFixed(1)}px)`,
        )
      }
      if (hasHorizontalCenteringCheck && Math.abs(leftGap - rightGap) > 1) {
        issues.push(
          `text ink off centre horizontally (left ${leftGap.toFixed(1)}px, right ${rightGap.toFixed(1)}px)`,
        )
      } else if (hasLeadingGraphic) {
        horizontalExclusion = 'leading graphic precedes text in a left-aligned control'
      } else if (!isContentCentred && leftGap < minimumClearance - clearanceMeasurementTolerance) {
        issues.push(
          `text ink left clearance ${leftGap.toFixed(1)}px (minimum ${minimumClearance.toFixed(1)}px)`,
        )
      }
    }
    const occludedEdgeWidth =
      pseudoStyle.boxShadow === 'none' || !Number.isFinite(minimumClearance)
        ? 0
        : ringWidth + minimumClearance
    for (const inkBounds of focusedInkBounds) {
      const visibleInkBounds = {
        left: Math.max(inkBounds.left, ringOuter.left + occludedEdgeWidth),
        top: Math.max(inkBounds.top, ringOuter.top + occludedEdgeWidth),
        right: Math.min(inkBounds.right, ringOuter.right - occludedEdgeWidth),
        bottom: Math.min(inkBounds.bottom, ringOuter.bottom - occludedEdgeWidth),
      }
      if (
        visibleInkBounds.left >= visibleInkBounds.right ||
        visibleInkBounds.top >= visibleInkBounds.bottom
      ) {
        continue
      }
      const clearances = {
        left: visibleInkBounds.left - ringInner.left,
        top: visibleInkBounds.top - ringInner.top,
        right: ringInner.right - visibleInkBounds.right,
        bottom: ringInner.bottom - visibleInkBounds.bottom,
      }
      const [closestSide, closestClearance] = Object.entries(clearances).reduce((closest, side) =>
        side[1] < closest[1] ? side : closest,
      )
      if (closestClearance < minimumClearance - clearanceMeasurementTolerance) {
        issues.push(`too close to text (${closestSide} ${closestClearance.toFixed(1)}px)`)
        break
      }
    }
  }
  const stop = `${focusedElement.tagName}.${focusedElement.className} ${focusedElement.textContent?.trim().slice(0, 35)}`
  return {
    stop,
    stopPath: stopPath.join('.'),
    issues: [...new Set(issues)],
    opticalExclusion,
    horizontalExclusion,
    hasOpticalAudit,
    hasVerticalCenteringCheck,
    hasHorizontalCenteringCheck,
    focusedBandGaps,
  }
}

test.beforeEach(async ({ page }) => {
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const item = {
      ...capturedArmor,
      slug: 'test-633',
      augment_slots: ['blue', 'sun'].map((label, sort_order) => ({
        ...capturedArmor.augment_slots[0],
        family: 'standard',
        label,
        variant: label,
        sort_order,
      })),
      quests: capturedArmor.quests.map((quest) => ({
        ...quest,
        chest: capturedRing.quests[0].chest,
        name: 'The Key to the Mythal',
      })),
    }
    const listedItem = {
      slug: item.slug,
      name: item.name,
      slot: item.slot,
      category: item.category,
      item_type: item.item_type,
      minimum_level: item.minimum_level,
      enhancement_bonus: item.enhancement_bonus,
      icon: item.icon,
      pack: 'Reign of Madness',
      is_raid: false,
      is_rare: false,
      is_legacy: item.is_legacy,
    }
    const response =
      path === '/v1/items/test-633'
        ? item
        : path === `/v1/items/${capturedRing.slug}`
          ? capturedRing
          : path === `/v1/sets/${capturedSet.slug}`
            ? capturedSet
            : path === '/v1/items'
              ? { total: 1, limit: 200, offset: 0, items: [listedItem] }
              : { total: 0, limit: 200, offset: 0, items: [], sets: [], effects: [], quests: [] }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    })
  })
})

for (const viewportWidth of viewportWidths) {
  for (const route of focusedRoutes) {
    test(`every Tab stop keeps its box and has a clear, rounded, unclipped ring at ${viewportWidth}px on ${route}`, async ({
      page,
    }) => {
      if (route === '/dev/components') test.slow()
      await page.setViewportSize({ width: viewportWidth, height: 900 })
      await page.goto(route)
      await expect(page.locator('.app-nav-bar')).toBeVisible()
      if (
        route === '/resources/items' ||
        (route === '/resources/items/test-633' && viewportWidth === 1440)
      ) {
        await expect(page.getByRole('table', { name: 'items list', exact: true })).toBeVisible()
      }
      if (route === '/resources/items/test-633') {
        await expect(page.getByRole('region', { name: 'Item details', exact: true })).toBeVisible()
      }
      if (route === '/settings') {
        await expect(page.getByRole('group', { name: 'Theme', exact: true })).toBeVisible()
      }
      if (route === '/gear') {
        await expect(page.locator('.gear-view-toolbar .underline-tab').first()).toBeVisible()
      }
      if (route === '/build-plan') {
        await expect(page.locator('.build-plan-view-sections')).toBeVisible()
      }
      if ((route === '/build-plan' || route === '/gear') && viewportWidth === 1440) {
        await expect(page.getByRole('complementary', { name: 'Stats', exact: true })).toBeVisible()
      }
      if (route === '/dev/components') {
        await expect(page.locator('.component-gallery__specimen').last()).toBeVisible()
      }
      await page.evaluate(() => document.fonts.ready)
      const focusableCandidateCount = await page
        .locator('a[href], button, input, select, textarea, [tabindex], .app-content')
        .count()

      const ringFailures: string[] = []
      const visitedStops = new Set<string>()
      const verticalCenteringStops = new Set<string>()
      const horizontalCenteringStops = new Set<string>()
      let opticallyAuditedStops = 0
      let firstStop = ''
      let didWrap = false
      for (let tabIndex = 0; tabIndex <= focusableCandidateCount; tabIndex += 1) {
        await page.evaluate(captureRestGeometry)
        await page.keyboard.press('Tab')
        const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
        if (focusedRing.stopPath === 'body' && visitedStops.size > 5) {
          didWrap = true
          break
        }
        if (!firstStop) firstStop = focusedRing.stopPath
        else if (focusedRing.stopPath === firstStop) {
          didWrap = true
          break
        }
        visitedStops.add(focusedRing.stopPath)
        if (focusedRing.hasOpticalAudit) opticallyAuditedStops += 1
        if (focusedRing.hasVerticalCenteringCheck) verticalCenteringStops.add(focusedRing.stop)
        if (focusedRing.hasHorizontalCenteringCheck) horizontalCenteringStops.add(focusedRing.stop)
        if (focusedRing.issues.length) {
          ringFailures.push(`${focusedRing.stop}: ${focusedRing.issues.join(', ')}`)
        }
      }
      expect(didWrap).toBe(true)
      expect(visitedStops.size).toBeGreaterThan(5)
      expect(opticallyAuditedStops).toBeGreaterThan(0)
      console.info(
        `${viewportWidth}px ${route} ink centring stops: ${JSON.stringify({ vertical: [...verticalCenteringStops].sort(), horizontal: [...horizontalCenteringStops].sort() })}`,
      )
      expect(ringFailures).toEqual([])
    })
  }
}

for (const [ownerCase, overflowX, overflowY, borderWidth, ringInsets, isClipped] of [
  ['auto overflow with an overhanging ring', 'auto', 'auto', '0', '-4px', true],
  ['scroll overflow with an overhanging ring', 'scroll', 'scroll', '0', '-4px', true],
  [
    'hidden overflow with a ring inside its borders',
    'hidden',
    'hidden',
    '2px 3px 4px 5px',
    '0',
    false,
  ],
  ['clip overflow with a ring inside its borders', 'clip', 'clip', '2px 3px 4px 5px', '0', false],
  ['horizontal clipping with vertical overhang', 'clip', 'visible', '0', '-4px 0', false],
  ['vertical clipping with horizontal overhang', 'visible', 'clip', '0', '0 -4px', false],
] as const) {
  test(`a pseudo ring respects its owner's clip: ${ownerCase}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/dev/components')
    const button = page.locator('.filter-chip-clear-all').first()
    await expect(button).toBeVisible()
    await page.addStyleTag({
      content: `
        .filter-chip-clear-all {
          overflow-x: ${overflowX};
          overflow-y: ${overflowY};
          border: solid transparent;
          border-width: ${borderWidth};
        }
        .filter-chip-clear-all:focus-visible::after { inset: ${ringInsets}; }
      `,
    })
    await button.focus()
    await page.keyboard.press('Shift+Tab')
    await expect(button).not.toBeFocused()
    await page.evaluate(captureRestGeometry)
    await page.keyboard.press('Tab')
    await expect(button).toBeFocused()
    const owner = await button.evaluate((element) => ({
      className: element.className,
      overflowX: getComputedStyle(element).overflowX,
      overflowY: getComputedStyle(element).overflowY,
      ringContent: getComputedStyle(element, '::after').content,
    }))
    expect(owner.overflowX).toBe(overflowX)
    expect(owner.overflowY).toBe(overflowY)
    expect(owner.ringContent).toBe('""')
    const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
    expect(focusedRing.issues.includes(`clipped by ${owner.className}`)).toBe(isClipped)
  })
}

for (const topShift of [0, 0.6]) {
  test(`the effect ledger bottom rule spans the scrollport after horizontal scrolling with a ${topShift}px shift`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 900 })
    await page.goto('/dev/components')
    await page.addStyleTag({ content: `.component-gallery { padding-top: ${topShift}px; }` })
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Shield', exact: true }),
    })
    const table = specimen.locator('.resources-effect-ledger .ledger-table').first()
    await table.scrollIntoViewIfNeeded()
    await page.evaluate(() => document.fonts.ready)
    const geometry = await table.evaluate((element) => {
      const bounds = element.getBoundingClientRect()
      const lastRow = element.querySelector('.ledger-row:last-child')!.getBoundingClientRect()
      return {
        left: bounds.left,
        width: bounds.width,
        ruleTop: lastRow.bottom,
        maximumScrollLeft: element.scrollWidth - element.clientWidth,
      }
    })
    expect(geometry.maximumScrollLeft).toBeGreaterThan(0)
    const clip = {
      x: geometry.left,
      y: Math.floor(geometry.ruleTop),
      width: geometry.width,
      height: 3,
    }
    const reservedSpace = await page.screenshot({ clip: { ...clip, y: clip.y + 3, height: 1 } })
    for (const scrollLeft of [
      0,
      Math.floor(geometry.maximumScrollLeft / 2),
      geometry.maximumScrollLeft,
    ]) {
      await table.evaluate((element, left) => {
        element.scrollLeft = left
      }, scrollLeft)
      await expect.poll(() => table.evaluate((element) => element.scrollLeft)).toBe(scrollLeft)
      const ruleBand = await page.screenshot({ clip })
      const coverage = await page.evaluate(
        async (imageUrls) => {
          const images = await Promise.all(
            imageUrls.map(async (imageUrl) => {
              const image = new Image()
              image.src = imageUrl
              await image.decode()
              const canvas = document.createElement('canvas')
              canvas.width = image.width
              canvas.height = image.height
              const context = canvas.getContext('2d')!
              context.drawImage(image, 0, 0)
              return context.getImageData(0, 0, image.width, image.height)
            }),
          )
          const [rulePixels, blankPixels] = images
          const paintedColumnsByRow = []
          for (let row = 0; row < rulePixels.height; row += 1) {
            let paintedColumns = 0
            for (let column = 0; column < rulePixels.width; column += 1) {
              const offset = (row * rulePixels.width + column) * 4
              if (
                rulePixels.data
                  .slice(offset, offset + 4)
                  .some((channel, index) => channel !== blankPixels.data[column * 4 + index])
              ) {
                paintedColumns += 1
              }
            }
            paintedColumnsByRow.push(paintedColumns)
          }
          return { paintedColumns: Math.max(...paintedColumnsByRow), width: rulePixels.width }
        },
        [ruleBand, reservedSpace].map(
          (image) => `data:image/png;base64,${image.toString('base64')}`,
        ),
      )
      expect.soft(coverage.paintedColumns, `rule at scrollLeft ${scrollLeft}`).toBe(coverage.width)
    }
  })
}

test("the chip's count badge covers the × ring", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/dev/components')
  const specimen = page.locator('.component-gallery__specimen').filter({
    has: page.getByRole('heading', { name: 'Applied with match modes', exact: true }),
  })
  const removeButton = specimen.locator('.filter-chip-remove').first()
  await expect(removeButton).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await removeButton.focus()
  await page.keyboard.press('Shift+Tab')
  await expect(removeButton).not.toBeFocused()
  await page.evaluate(captureRestGeometry)
  await page.keyboard.press('Tab')
  await expect(removeButton).toBeFocused()
  const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
  expect.soft(focusedRing.issues.filter((issue) => issue.includes('neighbouring text'))).toEqual([])
  await page.addStyleTag({
    content:
      '.filter-chip-badge, .filter-chip-remove:focus-visible::after { pointer-events: auto; }',
  })
  const paintOrder = await removeButton.evaluate((element) => {
    const badge = element.nextElementSibling!
    const buttonBounds = element.getBoundingClientRect()
    const badgeBounds = badge.getBoundingClientRect()
    const ringStyle = getComputedStyle(element, '::after')
    const ringTop = buttonBounds.top + Number.parseFloat(ringStyle.top)
    const x = badgeBounds.left + 2
    const y = ringTop + Number.parseFloat(ringStyle.borderTopWidth) / 2
    const paintedElements = document.elementsFromPoint(x, y)
    return {
      pointerEvents: ringStyle.pointerEvents,
      isInsideBadge:
        x > badgeBounds.left &&
        x < badgeBounds.right &&
        y > badgeBounds.top &&
        y < badgeBounds.bottom,
      badgeIndex: paintedElements.indexOf(badge),
      buttonIndex: paintedElements.indexOf(element),
    }
  })
  expect(paintOrder.pointerEvents).toBe('auto')
  expect(paintOrder.isInsideBadge).toBe(true)
  expect(paintOrder.badgeIndex).toBeGreaterThanOrEqual(0)
  expect(paintOrder.buttonIndex).toBeGreaterThan(paintOrder.badgeIndex)
})

for (const [variant, style] of [
  ['transparent badge', '.filter-chip-badge { background: transparent; box-shadow: none; }'],
  [
    'translucent badge',
    '.filter-chip-badge { background: rgb(168 134 58 / 50%); box-shadow: none; }',
  ],
  ['raised ring', '.filter-chip-remove { z-index: 1; }'],
  ['displaced badge', '.filter-chip-badge { top: -12px; }'],
  ['earlier badge', ''],
  [
    'exposed ring near the digit',
    '.filter-chip-badge { min-width: 0; width: 11px; padding-inline: 0; right: -3px; }',
  ],
]) {
  test(`a digit beside the ring is still too close when nothing covers the ring: ${variant}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/dev/components')
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Applied with match modes', exact: true }),
    })
    const removeButton = specimen.locator('.filter-chip-remove').first()
    await expect(removeButton).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    if (style) await page.addStyleTag({ content: style })
    if (variant === 'earlier badge') {
      await removeButton.evaluate((element) => element.before(element.nextElementSibling!))
    }
    await removeButton.focus()
    await page.keyboard.press('Shift+Tab')
    await expect(removeButton).not.toBeFocused()
    await page.evaluate(captureRestGeometry)
    await page.keyboard.press('Tab')
    await expect(removeButton).toBeFocused()
    const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
    expect(
      focusedRing.issues.some((issue) => issue.startsWith('too close to neighbouring text')),
    ).toBe(true)
  })
}

for (const viewportWidth of viewportWidths) {
  test(`word sockets stay below every symbol row at ${viewportWidth}px`, async ({ page }) => {
    await page.setViewportSize({ width: viewportWidth, height: 900 })
    await page.goto('/dev/components')
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Every socket family', exact: true }),
    })
    await expect(specimen).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect(specimen.locator('.resources-augment-slots')).toHaveCount(2)
    for (const list of await specimen.locator('.resources-augment-slots').all()) {
      const geometry = await list.evaluate((element) => ({
        symbolBottom: Math.max(
          ...Array.from(
            element.querySelectorAll('.augment-slot-symbol'),
            (symbol) => symbol.getBoundingClientRect().bottom,
          ),
        ),
        wordTops: Array.from(
          element.querySelectorAll('.augment-slot-word'),
          (word) => word.getBoundingClientRect().top,
        ),
      }))
      expect(geometry.wordTops.length).toBeGreaterThan(0)
      for (const wordTop of geometry.wordTops) {
        expect.soft(wordTop).toBeGreaterThan(geometry.symbolBottom)
      }
    }
  })

  test(`a note marker follows its name's last word at ${viewportWidth}px`, async ({ page }) => {
    await page.setViewportSize({ width: viewportWidth, height: 900 })
    await page.goto('/dev/components')
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Game-bug notes', exact: true }),
    })
    await expect(specimen).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (const labelSelector of ['.ledger-cell', '.detail-value-row__label']) {
      const label = specimen.locator(labelSelector).filter({ hasText: 'Charisma' })
      const geometry = await label.evaluate((element) => {
        const marker = element.querySelector('.resources-note-marker')!
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
        while (walker.nextNode()) {
          if (walker.currentNode.textContent?.includes('Charisma')) break
        }
        const range = document.createRange()
        range.selectNodeContents(walker.currentNode)
        const wordBounds = range.getBoundingClientRect()
        const markerBounds = marker.getBoundingClientRect()
        return {
          wordTop: wordBounds.top,
          wordBottom: wordBounds.bottom,
          wordRight: wordBounds.right,
          markerTop: markerBounds.top,
          markerBottom: markerBounds.bottom,
          markerLeft: markerBounds.left,
        }
      })
      expect(geometry.markerTop).toBeLessThan(geometry.wordBottom)
      expect(geometry.markerBottom).toBeGreaterThan(geometry.wordTop)
      expect(geometry.markerLeft).toBeGreaterThan(geometry.wordRight)
    }
  })
}

test('a note marker under a line of its name keeps its ring clear of a descender', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 })
  await page.goto('/dev/components')
  const specimen = page.locator('.component-gallery__specimen').filter({
    has: page.getByRole('heading', { name: 'Unverified notes', exact: true }),
  })
  const label = specimen
    .locator('.detail-value-row__label')
    .filter({ hasText: 'Elemental Resistance' })
  await expect(label).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const marker = label.locator('.resources-note-marker')
  await marker.focus()
  await page.keyboard.press('Shift+Tab')
  await expect(marker).not.toBeFocused()
  await page.evaluate(captureRestGeometry)
  await page.keyboard.press('Tab')
  await expect(marker).toBeFocused()
  const clearance = await label.evaluate((element) => {
    const marker = element.querySelector('.resources-note-marker')!
    const ringTop =
      marker.getBoundingClientRect().top +
      Number.parseFloat(getComputedStyle(marker, '::after').top)
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const lines: { baseline: number; descent: number }[] = []
    const context = document.createElement('canvas').getContext('2d')!
    while (walker.nextNode()) {
      const node = walker.currentNode as Text
      if (!node.textContent?.trim() || marker.contains(node)) continue
      const style = getComputedStyle(node.parentElement!)
      context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      const metrics = context.measureText('g')
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const bounds of range.getClientRects()) {
        const baseline =
          bounds.top +
          (bounds.height - metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2 +
          metrics.fontBoundingBoxAscent
        if (baseline < ringTop) lines.push({ baseline, descent: metrics.actualBoundingBoxDescent })
      }
    }
    const previousLine = lines.sort((first, second) => second.baseline - first.baseline)[0]
    return {
      gap: ringTop - previousLine.baseline,
      minimum:
        previousLine.descent +
        Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            '--focus-ring-neighbour-clearance',
          ),
        ),
    }
  })
  expect(clearance.gap).toBeGreaterThanOrEqual(clearance.minimum)
})

for (const viewportWidth of viewportWidths) {
  test(`a noted row keeps its marker rings clear of its first damage line at ${viewportWidth}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewportWidth, height: 900 })
    await page.goto('/dev/components')
    const specimen = page.locator('.component-gallery__specimen').filter({
      has: page.getByRole('heading', { name: 'Noted damage lines', exact: true }),
    })
    await expect(specimen).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (const rowSelector of ['.ledger-row', '.resources-hover-effect-row']) {
      const rows = specimen.locator(`${rowSelector}:has(.resources-note-marker)`)
      await expect(rows).toHaveCount(2)
      for (const row of await rows.all()) {
        for (const marker of await row.locator('.resources-note-marker').all()) {
          await marker.focus()
          await page.keyboard.press('Shift+Tab')
          await expect(marker).not.toBeFocused()
          await page.evaluate(captureRestGeometry)
          await page.keyboard.press('Tab')
          await expect(marker).toBeFocused()
          const clearance = await marker.evaluate((element) => {
            const row = element.closest('.ledger-row, .resources-hover-effect-row')!
            const damage = row.querySelector('.resources-effect-damage')!
            const text = damage.firstChild as Text
            const textStyle = getComputedStyle(damage)
            const context = document.createElement('canvas').getContext('2d')!
            const markerBounds = element.getBoundingClientRect()
            const ringStyle = getComputedStyle(element, '::after')
            const ring = {
              left: markerBounds.left + Number.parseFloat(ringStyle.left),
              right: markerBounds.right - Number.parseFloat(ringStyle.right),
              bottom: markerBounds.bottom - Number.parseFloat(ringStyle.bottom),
            }
            const wordGaps = [...text.data.matchAll(/\S+/g)].map((word) => {
              const range = document.createRange()
              range.setStart(text, word.index)
              range.setEnd(text, word.index + word[0].length)
              const bounds = range.getBoundingClientRect()
              context.font = `${textStyle.fontStyle} ${textStyle.fontWeight} ${textStyle.fontSize} ${textStyle.fontFamily}`
              context.letterSpacing = textStyle.letterSpacing
              const metrics = context.measureText(word[0])
              const baseline =
                bounds.top +
                (bounds.height - metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) /
                  2 +
                metrics.fontBoundingBoxAscent
              const outlineScale = 64
              context.font = `${textStyle.fontStyle} ${textStyle.fontWeight} ${Number.parseFloat(textStyle.fontSize) * outlineScale}px ${textStyle.fontFamily}`
              context.letterSpacing =
                textStyle.letterSpacing === 'normal'
                  ? 'normal'
                  : `${Number.parseFloat(textStyle.letterSpacing) * outlineScale}px`
              const outline = context.measureText(word[0])
              const inkLeft = bounds.left - outline.actualBoundingBoxLeft / outlineScale
              const inkRight =
                bounds.right -
                outline.width / outlineScale +
                outline.actualBoundingBoxRight / outlineScale
              const inkTop = baseline - outline.actualBoundingBoxAscent / outlineScale
              return Math.hypot(
                Math.max(ring.left - inkRight, inkLeft - ring.right, 0),
                Math.max(inkTop - ring.bottom, 0),
              )
            })
            return {
              gap: Math.min(...wordGaps),
              minimum: Number.parseFloat(
                getComputedStyle(document.documentElement).getPropertyValue(
                  '--focus-ring-neighbour-clearance',
                ),
              ),
            }
          })
          expect.soft(clearance.gap).toBeGreaterThanOrEqual(clearance.minimum)
          const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
          expect.soft(focusedRing.issues).toEqual([])
        }
      }
    }
  })
}

test('focusing the last rail row scrolls the rail without counting as a moved sibling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/dev/components')
  const rail = page.locator('.app-nav-bar')
  const githubLink = rail.getByRole('link', { name: 'GitHub', exact: true })
  await expect(githubLink).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const railStopCount = await rail.locator('a[href], button, [tabindex]').count()
  for (let tabIndex = 0; tabIndex <= railStopCount; tabIndex += 1) {
    if (
      await githubLink.evaluate(
        (element) => element.previousElementSibling === document.activeElement,
      )
    )
      break
    await page.keyboard.press('Tab')
  }
  await rail.evaluate((element) => {
    element.scrollTop = 0
  })
  const railBottom = await rail.evaluate((element) => element.getBoundingClientRect().bottom)
  expect(
    await githubLink.evaluate((element) => element.getBoundingClientRect().top),
  ).toBeGreaterThan(railBottom)
  const previousScrollTop = await rail.evaluate((element) => element.scrollTop)
  await page.evaluate(captureRestGeometry)
  await page.keyboard.press('Tab')
  await expect(githubLink).toBeFocused()
  expect(await rail.evaluate((element) => element.scrollTop)).toBeGreaterThan(previousScrollTop)
  const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
  expect(focusedRing.issues).not.toContain('next sibling moved on focus')
})

test('a sibling that moves on focus is still caught', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/resources/items/test-633')
  const sourceLink = page
    .locator('.resources-item-source-title .resources-hover-anchor')
    .filter({ hasText: 'The Key to the Mythal' })
  await expect(sourceLink).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.addStyleTag({
    content:
      '.resources-item-source-title:has(:focus-visible) + [data-tip] { margin-left: var(--space-0-5); }',
  })
  await sourceLink.focus()
  await page.keyboard.press('Shift+Tab')
  await expect(sourceLink).not.toBeFocused()
  await page.evaluate(captureRestGeometry)
  await page.keyboard.press('Tab')
  await expect(sourceLink).toBeFocused()
  const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
  expect(focusedRing.issues).toContain('next sibling moved on focus')
})

test("the last rail row's neighbour is still compared when the rail does not scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/settings')
  const rail = page.locator('.app-nav-bar')
  const githubLink = rail.getByRole('link', { name: 'GitHub', exact: true })
  await expect(githubLink).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.addStyleTag({
    content:
      '.app-nav-bar:has(.nav-bar-row:last-child:focus-visible) + * { margin-left: var(--space-0-5); }',
  })
  let previousScrollTop = await rail.evaluate((element) => element.scrollTop)
  const railStopCount = await rail.locator('a[href], button, [tabindex]').count()
  for (let tabIndex = 0; tabIndex <= railStopCount; tabIndex += 1) {
    if (await githubLink.evaluate((element) => element === document.activeElement)) break
    previousScrollTop = await rail.evaluate((element) => element.scrollTop)
    await page.evaluate(captureRestGeometry)
    await page.keyboard.press('Tab')
  }
  await expect(githubLink).toBeFocused()
  expect(await rail.evaluate((element) => element.scrollTop)).toBe(previousScrollTop)
  const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
  expect(focusedRing.issues).toContain('next sibling moved on focus')
})

test('source title rings centre on the lettering band whether or not the name descends', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/dev/components')
  await expect(page.locator('.component-gallery')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const name of ["Delver's Hollow", 'Gallery Forge']) {
    const sourceLink = page
      .locator('.resources-item-source-title .resources-hover-anchor')
      .filter({ hasText: name })
      .first()
    await sourceLink.focus()
    await page.keyboard.press('Shift+Tab')
    await expect(sourceLink).not.toBeFocused()
    await page.evaluate(captureRestGeometry)
    await page.keyboard.press('Tab')
    await expect(sourceLink).toBeFocused()
    const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
    expect.soft(focusedRing.hasOpticalAudit, name).toBe(true)
    expect.soft(focusedRing.hasVerticalCenteringCheck, name).toBe(true)
    const bandGaps = focusedRing.focusedBandGaps
    expect(bandGaps).not.toBeNull()
    if (bandGaps) {
      expect.soft(Math.abs(bandGaps.top - bandGaps.bottom), name).toBeLessThanOrEqual(1)
    }
    expect
      .soft(focusedRing.issues.filter((issue) => issue.includes('too close to text')))
      .toEqual([])
    if (name === "Delver's Hollow") {
      await sourceLink.evaluate((element) => {
        const title = element.parentElement!
        const top = Number.parseFloat(getComputedStyle(title, '::after').top)
        title.style.setProperty('--focus-ring-proxy-top', `${top + 2}px`)
      })
      const shiftedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
      expect
        .soft(
          shiftedRing.issues.some((issue) => issue.startsWith('text ink off centre vertically')),
        )
        .toBe(true)
    }
  }
})

test('a source title focused at a scroll edge shows its whole ring', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/dev/components')
  await expect(page.locator('.component-gallery')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const titleClass of ['resources-item-source-title', 'resources-item-source-brief-title']) {
    const sourceLink = page
      .locator(`.${titleClass} .resources-hover-anchor`)
      .filter({ hasText: "Delver's Hollow" })
    for (const edge of ['bottom', 'top']) {
      await sourceLink.focus()
      await page.keyboard.press('Shift+Tab')
      await expect(sourceLink).not.toBeFocused()
      const expectedTop = await sourceLink.evaluate((element, edge) => {
        const scrollContainer = element.closest<HTMLElement>('.app-content')!
        const scrollportTop =
          scrollContainer.getBoundingClientRect().top + scrollContainer.clientTop
        const anchorBounds = element.getBoundingClientRect()
        const targetTop =
          edge === 'top'
            ? scrollportTop + 2
            : scrollportTop + scrollContainer.clientHeight - anchorBounds.height
        scrollContainer.scrollTop += anchorBounds.top - targetTop
        return targetTop
      }, edge)
      await expect
        .poll(() => sourceLink.evaluate((element) => element.getBoundingClientRect().top))
        .toBeCloseTo(expectedTop, 0)
      await page.evaluate(captureRestGeometry)
      await page.keyboard.press('Tab')
      await expect(sourceLink).toBeFocused()
      const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
      expect
        .soft(
          focusedRing.issues.filter((issue) => issue.startsWith('clipped by')),
          `${titleClass} at ${edge}`,
        )
        .toEqual([])
    }
  }
})

test('source title ring clears the chest line and centres on its lettering', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/resources/items/test-633')
  const sourceRow = page.locator('.resources-item-source-row').filter({
    hasText: 'The Key to the Mythal',
  })
  await expect(sourceRow.getByText('End chest')).toBeVisible()
  const sourceLink = sourceRow.locator('.resources-hover-anchor')
  await page.evaluate(() => document.fonts.ready)
  for (let tabIndex = 0; tabIndex < 100; tabIndex += 1) {
    if (await sourceLink.evaluate((element) => element === document.activeElement)) break
    await page.keyboard.press('Tab')
  }
  await expect(sourceLink).toBeFocused()
  const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
  expect(focusedRing.hasOpticalAudit).toBe(true)
  const bandGaps = focusedRing.focusedBandGaps
  expect(bandGaps).not.toBeNull()
  if (bandGaps) expect(Math.abs(bandGaps.top - bandGaps.bottom)).toBeLessThanOrEqual(1)
  expect(focusedRing.focusedBandGaps?.right).toBeGreaterThanOrEqual(
    4 - clearanceMeasurementTolerance,
  )
  const ringToWikiIcon = await sourceRow.evaluate((row) => {
    const title = row.querySelector<HTMLElement>('.resources-item-source-title')!
    const ring = getComputedStyle(title, '::after')
    const wikiGlyph = row.querySelector<SVGElement>('.wiki-link-icon svg')!
    return (
      wikiGlyph.getBoundingClientRect().left -
      (title.getBoundingClientRect().right - Number.parseFloat(ring.right))
    )
  })
  expect(ringToWikiIcon).toBeGreaterThanOrEqual(3 - clearanceMeasurementTolerance)
  expect.soft(focusedRing.issues.filter((issue) => issue.includes('neighbouring text'))).toEqual([])
  expect.soft(focusedRing.issues.filter((issue) => issue.startsWith('text ink'))).toEqual([])
  expect
    .soft(focusedRing.issues.filter((issue) => issue.startsWith('too close to text')))
    .toEqual([])
})

for (const viewportWidth of viewportWidths) {
  test(`inline cost name rings cover each font and lettering shape at ${viewportWidth}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewportWidth, height: 900 })
    await page.goto('/dev/components')
    await expect(page.locator('.cost-line').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (const [variant, blockClass, fontSize] of [
      ['pane', 'resources-item-source-price', '12px'],
      ['hover', 'resources-item-source-price', '12px'],
      ['pane', 'resources-recipe-row__costs', '14px'],
      ['hover', 'resources-recipe-row__costs', '12.5px'],
    ] as const) {
      const anchors = page.locator(
        `.component-gallery__figure .detail-card--${variant} .${blockClass} .resources-hover-anchor`,
      )
      for (const hasDescender of [true, false]) {
        const index = await anchors.evaluateAll(
          (elements, hasDescender) =>
            elements.findIndex(
              (element) =>
                /[gjpqy]/.test(element.textContent ?? '') === hasDescender &&
                element.getBoundingClientRect().height <=
                  Number.parseFloat(getComputedStyle(element).lineHeight) + 0.5,
            ),
          hasDescender,
        )
        expect(
          index,
          `${variant} ${blockClass}, descender: ${hasDescender}`,
        ).toBeGreaterThanOrEqual(0)
        const anchor = anchors.nth(index)
        await anchor.focus()
        await page.keyboard.press('Shift+Tab')
        await expect(anchor).not.toBeFocused()
        await page.evaluate(captureRestGeometry)
        await page.keyboard.press('Tab')
        await expect(anchor).toBeFocused()
        expect(await anchor.evaluate((element) => getComputedStyle(element).fontSize)).toBe(
          fontSize,
        )
        const ring = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
        expect(ring.hasVerticalCenteringCheck).toBe(true)
        expect
          .soft(ring.issues, `${variant} ${fontSize}: ${await anchor.textContent()}`)
          .toEqual([])
        await anchor.evaluate((element) => {
          const top = Number.parseFloat(getComputedStyle(element, '::after').top)
          ;(element as HTMLElement).style.setProperty('--focus-ring-proxy-top', `${top + 2}px`)
        })
        const wrongTop = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
        expect(
          wrongTop.issues.some((issue) => issue.startsWith('text ink off centre vertically')),
        ).toBe(true)
        console.info(`${variant} ${fontSize} wrong top: ${wrongTop.issues.join('; ')}`)
        await anchor.evaluate((element) =>
          (element as HTMLElement).style.removeProperty('--focus-ring-proxy-top'),
        )
        if (hasDescender) {
          await anchor.evaluate((element) => {
            const bottom = Number.parseFloat(getComputedStyle(element, '::after').bottom)
            ;(element as HTMLElement).style.setProperty(
              '--focus-ring-proxy-bottom',
              `${bottom + 2}px`,
            )
          })
          const wrongBottom = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
          expect(wrongBottom.issues.some((issue) => issue.startsWith('too close to text'))).toBe(
            true,
          )
          console.info(`${variant} ${fontSize} wrong bottom: ${wrongBottom.issues.join('; ')}`)
          await anchor.evaluate((element) =>
            (element as HTMLElement).style.removeProperty('--focus-ring-proxy-bottom'),
          )
        }
      }
    }
  })

  test(`cost-line name ring clears its price and keeps its layout at ${viewportWidth}px`, async ({
    page,
  }) => {
    await page.route(`**/v1/items/${capturedPricedItem.slug}`, (route) =>
      route.fulfill({ json: capturedPricedItem }),
    )
    await page.route(`**/v1/vendors/${capturedVendor.slug}`, (route) =>
      route.fulfill({ json: capturedVendor }),
    )
    await page.setViewportSize({ width: viewportWidth, height: 900 })
    await page.goto(`/resources/items/${capturedPricedItem.slug}`)
    const link = page.locator('.resources-detail-pane .cost-line .resources-hover-anchor')
    await expect(link).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (let tabIndex = 0; tabIndex < 100; tabIndex++) {
      if (await link.evaluate((element) => element === document.activeElement)) break
      await page.evaluate(captureRestGeometry)
      await page.keyboard.press('Tab')
    }
    await expect(link).toBeFocused()
    const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
    expect(focusedRing.hasOpticalAudit).toBe(true)
    expect(focusedRing.issues).toEqual([])
    const focusedGeometry = await link.boundingBox()
    await link.press('t')
    await expect(link).toHaveAttribute('data-hover-card-pinned')
    await expect(page.locator('.hover-card--pinned[data-kind="itemList"]')).toBeVisible()
    expect(await link.boundingBox()).toEqual(focusedGeometry)
  })
}

test('brief Drops from link ring clears its descriptor and centres on its lettering', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/resources/items')
  const itemRow = page.locator('.ledger-row').first()
  await expect(itemRow).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await itemRow.hover()
  await expect(page.locator('.hover-card[data-hover-card]')).toBeVisible()
  await itemRow.press('t')
  const pinnedCard = page.locator('.hover-card--pinned[data-hover-card]')
  await expect(pinnedCard).toBeVisible()
  const sourceLink = pinnedCard
    .locator('.resources-item-source-brief-row .resources-hover-anchor')
    .filter({ hasText: 'The Key to the Mythal' })
  await expect(sourceLink).toBeVisible()
  for (let tabIndex = 0; tabIndex < 60; tabIndex += 1) {
    if (await sourceLink.evaluate((element) => element === document.activeElement)) break
    await page.keyboard.press('Tab')
  }
  await expect(sourceLink).toBeFocused()
  const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
  expect(focusedRing.hasOpticalAudit).toBe(true)
  const bandGaps = focusedRing.focusedBandGaps
  expect(bandGaps).not.toBeNull()
  if (bandGaps) expect(Math.abs(bandGaps.top - bandGaps.bottom)).toBeLessThanOrEqual(1)
  expect.soft(focusedRing.issues.filter((issue) => issue.includes('neighbouring text'))).toEqual([])
  expect.soft(focusedRing.issues.filter((issue) => issue.startsWith('text ink'))).toEqual([])
  expect
    .soft(focusedRing.issues.filter((issue) => issue.startsWith('too close to text')))
    .toEqual([])
})

test('stat pin ring keeps a scale corner and clears its glyph and neighboring text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/build-plan')
  await expect(page.getByRole('complementary', { name: 'Stats', exact: true })).toBeVisible()
  const pin = page.locator('.stats-panel-pin').first()
  for (let tabIndex = 0; tabIndex < 250; tabIndex += 1) {
    if (await pin.evaluate((element) => element === document.activeElement)) break
    await page.evaluate(captureRestGeometry)
    await page.keyboard.press('Tab')
  }
  await expect(pin).toBeFocused()
  const focusedRing = await page.evaluate(auditFocusedRing, clearanceMeasurementTolerance)
  expect(focusedRing.issues.filter((issue) => issue.includes('ring corner'))).toEqual([])
  expect(focusedRing.issues.filter((issue) => issue.includes('neighbouring text'))).toEqual([])
  const glyphClearance = await pin.evaluate((button) => {
    const pseudo = getComputedStyle(button, '::after')
    if (pseudo.content === 'none') return null
    const buttonBounds = button.getBoundingClientRect()
    const glyphBounds = button.querySelector('svg')!.getBoundingClientRect()
    const ringInner = {
      left:
        buttonBounds.left +
        Number.parseFloat(pseudo.left) +
        Number.parseFloat(pseudo.borderLeftWidth),
      top:
        buttonBounds.top + Number.parseFloat(pseudo.top) + Number.parseFloat(pseudo.borderTopWidth),
      right:
        buttonBounds.right -
        Number.parseFloat(pseudo.right) -
        Number.parseFloat(pseudo.borderRightWidth),
      bottom:
        buttonBounds.bottom -
        Number.parseFloat(pseudo.bottom) -
        Number.parseFloat(pseudo.borderBottomWidth),
    }
    return Math.min(
      glyphBounds.left - ringInner.left,
      glyphBounds.top - ringInner.top,
      ringInner.right - glyphBounds.right,
      ringInner.bottom - glyphBounds.bottom,
    )
  })
  expect(glyphClearance).not.toBeNull()
  expect(glyphClearance).toBeGreaterThanOrEqual(4 - clearanceMeasurementTolerance)
  const unpinnedPin = page.locator('.stats-panel-pin:not(.stats-panel-pin--pinned)').first()
  const unpinnedNameGap = await unpinnedPin.evaluate((button) => {
    const name = button.parentElement!.querySelector('.stats-panel-stat-name')!
    return name.getBoundingClientRect().left - button.getBoundingClientRect().right
  })
  expect(unpinnedNameGap).toBeCloseTo(4, 1)
  await unpinnedPin.click()
  const pinnedPin = page.locator('.stats-panel-pin--pinned').first()
  await expect(pinnedPin).toBeVisible()
  const pinnedNameGap = await pinnedPin.evaluate((button) => {
    const name = button.parentElement!.querySelector('.stats-panel-stat-name')!
    return name.getBoundingClientRect().left - button.getBoundingClientRect().right
  })
  expect(pinnedNameGap).toBeCloseTo(4, 1)
})

test('the build plan scroll region keeps keyboard scrolling and an inset ring', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 })
  await page.goto('/build-plan')
  const scrollRegion = page.locator('.app-content')
  await expect(scrollRegion).toBeVisible()
  for (let tabIndex = 0; tabIndex < 100; tabIndex += 1) {
    if (await scrollRegion.evaluate((element) => element === document.activeElement)) break
    await page.keyboard.press('Tab')
  }
  await expect(scrollRegion).toBeFocused()
  expect(
    await scrollRegion.evaluate((element) => {
      const ring = getComputedStyle(element, '::after')
      return ring.content !== 'none' && ring.boxShadow !== 'none'
    }),
  ).toBe(true)
  await page.keyboard.press('PageDown')
  await expect.poll(() => scrollRegion.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
})

for (const viewportWidth of viewportWidths) {
  test(`resting ledger rows keep square dividers and set headings keep their original top corners at ${viewportWidth}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewportWidth, height: 900 })
    await page.goto('/resources/items')
    const listRow = page.locator('.ledger-row').first()
    await expect(listRow).toBeVisible()
    const listShape = await listRow.evaluate((row) => ({
      corners: getComputedStyle(row).borderRadius,
      fillContent: getComputedStyle(row, '::before').content,
      height: row.getBoundingClientRect().height,
    }))
    expect(listShape).toEqual({ corners: '0px', fillContent: 'none', height: 32 })

    await page.goto(`/resources/items/${capturedRing.slug}`)
    const setHeading = page.locator('.resources-effect-ledger .ledger-row--heading').first()
    await expect(setHeading).toBeVisible()
    const headingCorners = await setHeading.evaluate((row) => {
      const style = getComputedStyle(row)
      return [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
      ]
    })
    expect(headingCorners).toEqual(['3px', '3px', '0px', '0px'])
    const otherCorners = await page
      .locator('.resources-effect-ledger .ledger-row:not(.ledger-row--heading)')
      .evaluateAll((rows) => rows.map((row) => getComputedStyle(row).borderRadius))
    expect(otherCorners.length).toBeGreaterThan(0)
    expect(otherCorners.every((radius) => radius === '0px')).toBe(true)
  })
}

for (const theme of ['Dark', 'Light']) {
  test(`${theme.toLowerCase()} focus rings contrast with their surfaces at representative stops`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/settings')
    await page
      .getByRole('group', { name: 'Theme', exact: true })
      .getByRole('button', { name: theme, exact: true })
      .click()
    await page.goto('/resources/items/test-633')
    await expect(page.getByRole('region', { name: 'Item details', exact: true })).toBeVisible()

    for (const selector of [
      '.nav-bar-row',
      '.ledger-row',
      '.resources-item-source-title .resources-hover-anchor',
    ]) {
      const stop = page.locator(selector).first()
      for (let tabIndex = 0; tabIndex < 200; tabIndex += 1) {
        if (await stop.evaluate((element) => element === document.activeElement)) break
        await page.keyboard.press('Tab')
      }
      await expect(stop).toBeFocused()
      const contrast = await stop.evaluate((element) => {
        const ringTarget = element.parentElement?.classList.contains('focus-ring-proxy')
          ? element.parentElement
          : element
        const pseudo = getComputedStyle(ringTarget, '::after')
        const ringColor =
          pseudo.content === 'none'
            ? getComputedStyle(ringTarget).outlineColor
            : pseudo.borderLeftColor
        const canvas = document.createElement('canvas')
        canvas.width = 1
        canvas.height = 1
        const context = canvas.getContext('2d')!
        context.fillStyle = getComputedStyle(document.body).backgroundColor
        context.fillRect(0, 0, 1, 1)
        const ancestors: Element[] = []
        for (let ancestor = ringTarget.parentElement; ancestor; ancestor = ancestor.parentElement) {
          ancestors.unshift(ancestor)
        }
        for (const ancestor of ancestors) {
          context.fillStyle = getComputedStyle(ancestor).backgroundColor
          context.fillRect(0, 0, 1, 1)
        }
        const surface = context.getImageData(0, 0, 1, 1).data
        context.fillStyle = ringColor
        context.fillRect(0, 0, 1, 1)
        const ring = context.getImageData(0, 0, 1, 1).data
        const luminance = (color: Uint8ClampedArray): number =>
          [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
            const channel = color[index] / 255
            return (
              sum +
              weight * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
            )
          }, 0)
        const surfaceLuminance = luminance(surface)
        const ringLuminance = luminance(ring)
        return (
          (Math.max(surfaceLuminance, ringLuminance) + 0.05) /
          (Math.min(surfaceLuminance, ringLuminance) + 0.05)
        )
      })
      expect(contrast, `${theme} ${selector}`).toBeGreaterThanOrEqual(3)
    }
  })
}

test('a selected row keeps the same selection fill and ring when pinned', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/resources/items')
  const row = page.locator('.ledger-row').first()
  await row.click()
  await expect(row).toHaveClass(/ledger-row--selected/)
  await row.press('ArrowDown')
  await row.press('ArrowUp')
  await expect(row).toBeFocused()
  const selectedFocus = await row.evaluate((element) => {
    const sample = document.createElement('span')
    sample.style.backgroundColor = 'var(--surface-selected)'
    element.append(sample)
    const expectedFill = getComputedStyle(sample).backgroundColor
    sample.remove()
    const style = getComputedStyle(element, '::before')
    const ring = getComputedStyle(element, '::after')
    return {
      fill: style.backgroundColor,
      ringColor: ring.borderLeftColor,
      ringWidth: ring.borderLeftWidth,
      ringRadius: ring.borderTopLeftRadius,
      ringTop: ring.top,
      ringBottom: ring.bottom,
      expectedFill,
    }
  })
  expect(selectedFocus.fill).toBe(selectedFocus.expectedFill)
  await row.press('t')
  await expect(row).toHaveAttribute('data-hover-card-pinned')
  const selectedPinned = await row.evaluate((element) => {
    const style = getComputedStyle(element, '::before')
    const ring = getComputedStyle(element, '::after')
    return {
      fill: style.backgroundColor,
      ringColor: ring.borderLeftColor,
      ringWidth: ring.borderLeftWidth,
      ringRadius: ring.borderTopLeftRadius,
      ringTop: ring.top,
      ringBottom: ring.bottom,
    }
  })
  expect(selectedPinned).toEqual({
    fill: selectedFocus.fill,
    ringColor: selectedFocus.ringColor,
    ringWidth: selectedFocus.ringWidth,
    ringRadius: selectedFocus.ringRadius,
    ringTop: selectedFocus.ringTop,
    ringBottom: selectedFocus.ringBottom,
  })
})

test('quest title keeps the source text edge, rest row height and hover card position', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/resources/items/test-633')
  const sourceRow = page.locator('.resources-item-source-row').filter({
    hasText: 'The Key to the Mythal',
  })
  await expect(sourceRow).toBeVisible()
  const geometry = await sourceRow.evaluate((row) => {
    const title = row.querySelector('.resources-item-source-title .resources-hover-anchor')!
    const descriptor = row.querySelector('.resources-item-source-descriptor')!
    const titleText = document.createRange()
    titleText.selectNodeContents(title)
    const descriptorText = document.createRange()
    descriptorText.selectNodeContents(descriptor)
    return {
      titleLeft: titleText.getBoundingClientRect().left,
      descriptorLeft: descriptorText.getBoundingClientRect().left,
      rowHeight: row.getBoundingClientRect().height,
    }
  })
  expect(Math.abs(geometry.titleLeft - geometry.descriptorLeft)).toBeLessThan(0.5)
  expect(geometry.rowHeight).toBeLessThan(60)
  await sourceRow.locator('.resources-hover-anchor').hover()
  const card = page.locator('[data-hover-card]').last()
  await expect(card).toBeVisible()
  await expect
    .poll(async () => {
      const cardBounds = await card.boundingBox()
      const rowBounds = await sourceRow.boundingBox()
      return cardBounds!.y - rowBounds!.y
    })
    .toBeCloseTo(32, 1)
})

for (const viewportWidth of viewportWidths) {
  test(`a hovered row and focused row share a rounded fill, and pinning keeps the focus look at ${viewportWidth}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewportWidth, height: 900 })
    await page.goto('/resources/items')
    const row = page.locator('.ledger-row').first()
    await expect(row).toBeVisible()
    await row.hover()
    const hoverStyle = await row.evaluate((element) => ({
      outlineStyle: getComputedStyle(element).outlineStyle,
      ringContent: getComputedStyle(element, '::after').content,
      fill: getComputedStyle(element, '::before').backgroundColor,
      fillRadius: getComputedStyle(element, '::before').borderTopLeftRadius,
    }))
    expect(hoverStyle.outlineStyle).toBe('none')
    expect(['none', 'normal']).toContain(hoverStyle.ringContent)
    expect(hoverStyle.fill).not.toBe('rgba(0, 0, 0, 0)')
    await page.mouse.move(0, 0)
    for (let tabIndex = 0; tabIndex < 80; tabIndex += 1) {
      if (await row.evaluate((element) => element === document.activeElement)) break
      await page.keyboard.press('Tab')
    }
    await expect(row).toBeFocused()
    const focusedStyle = await row.evaluate((element) => ({
      outlineColor: getComputedStyle(element).outlineColor,
      ringContent: getComputedStyle(element, '::after').content,
      ringColor: getComputedStyle(element, '::after').borderLeftColor,
      ringWidth: getComputedStyle(element, '::after').borderLeftWidth,
      fill: getComputedStyle(element, '::before').backgroundColor,
      fillRadius: getComputedStyle(element, '::before').borderTopLeftRadius,
      ringRadius: getComputedStyle(element, '::after').borderTopLeftRadius,
      ringTop: getComputedStyle(element, '::after').top,
      ringBottom: getComputedStyle(element, '::after').bottom,
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
    }))
    expect(focusedStyle.outlineColor).toBe('rgba(0, 0, 0, 0)')
    expect(focusedStyle.ringContent).not.toBe('none')
    expect(focusedStyle.ringColor).not.toBe('rgba(0, 0, 0, 0)')
    expect(focusedStyle.fill).toBe(hoverStyle.fill)
    expect(focusedStyle.fillRadius).toBe(hoverStyle.fillRadius)
    expect(focusedStyle.fillRadius).toBe(focusedStyle.ringRadius)
    await row.press('t')
    await expect(row).toHaveAttribute('data-hover-card-pinned')
    const pinnedStyle = await row.evaluate((element) => ({
      ringContent: getComputedStyle(element, '::after').content,
      ringColor: getComputedStyle(element, '::after').borderLeftColor,
      ringWidth: getComputedStyle(element, '::after').borderLeftWidth,
      ringRadius: getComputedStyle(element, '::after').borderTopLeftRadius,
      ringTop: getComputedStyle(element, '::after').top,
      ringBottom: getComputedStyle(element, '::after').bottom,
      fill: getComputedStyle(element, '::before').backgroundColor,
      fillRadius: getComputedStyle(element, '::before').borderTopLeftRadius,
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
    }))
    expect(pinnedStyle).toEqual({
      ringContent: focusedStyle.ringContent,
      ringColor: focusedStyle.ringColor,
      ringWidth: focusedStyle.ringWidth,
      ringRadius: focusedStyle.ringRadius,
      ringTop: focusedStyle.ringTop,
      ringBottom: focusedStyle.ringBottom,
      fill: focusedStyle.fill,
      fillRadius: focusedStyle.fillRadius,
      width: focusedStyle.width,
      height: focusedStyle.height,
    })
    expect(pinnedStyle.fillRadius).toBe(pinnedStyle.ringRadius)
  })

  test(`pinning a quest link keeps the focused ring and fill without moving layout at ${viewportWidth}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewportWidth, height: 900 })
    await page.goto('/resources/items/test-633')
    const link = page
      .locator('.resources-item-source-title .resources-hover-anchor')
      .filter({ hasText: 'The Key to the Mythal' })
    await expect(link).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (let tabIndex = 0; tabIndex < 80; tabIndex += 1) {
      if (await link.evaluate((element) => element === document.activeElement)) break
      await page.keyboard.press('Tab')
    }
    await expect(link).toBeFocused()
    type QuestLinkGeometry = {
      width: number
      height: number
      siblingLeft: number
      siblingTop: number
      ringContent: string
      ringRadius: string
      ringColor: string
      ringWidth: string
      ringTop: string
      ringBottom: string
      fill: string
    }
    const questLinkGeometry = (element: Element): QuestLinkGeometry => {
      const ring = element.parentElement as HTMLElement
      const sibling = ring.nextElementSibling as HTMLElement
      const bounds = element.getBoundingClientRect()
      const siblingBounds = sibling.getBoundingClientRect()
      return {
        width: bounds.width,
        height: bounds.height,
        siblingLeft: siblingBounds.left - bounds.left,
        siblingTop: siblingBounds.top - bounds.top,
        ringContent: getComputedStyle(ring, '::after').content,
        ringRadius: getComputedStyle(ring, '::after').borderTopLeftRadius,
        ringColor: getComputedStyle(ring, '::after').borderLeftColor,
        ringWidth: getComputedStyle(ring, '::after').borderLeftWidth,
        ringTop: getComputedStyle(ring, '::after').top,
        ringBottom: getComputedStyle(ring, '::after').bottom,
        fill: getComputedStyle(ring).backgroundColor,
      }
    }
    const settledQuestLinkGeometry = async (): Promise<QuestLinkGeometry> => {
      let settledGeometry = await link.evaluate(questLinkGeometry)
      await expect
        .poll(async () => {
          const previousFrameGeometry = await link.evaluate(questLinkGeometry)
          await page.evaluate(
            () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
          )
          settledGeometry = await link.evaluate(questLinkGeometry)
          return JSON.stringify(settledGeometry) === JSON.stringify(previousFrameGeometry)
        })
        .toBe(true)
      return settledGeometry
    }
    const focusedGeometry = await settledQuestLinkGeometry()
    expect(focusedGeometry.ringContent).not.toBe('none')
    await link.press('t')
    await expect(link).toHaveAttribute('data-hover-card-pinned')
    const pinnedCard = page.locator('.hover-card--pinned[data-hover-card]')
    await expect(pinnedCard).toBeVisible()
    await expect
      .poll(async () =>
        pinnedCard.evaluate((element) => {
          const bounds = element.getBoundingClientRect()
          const style = getComputedStyle(element)
          return (
            style.position === 'fixed' &&
            style.visibility === 'visible' &&
            Number.isFinite(Number.parseFloat(style.left)) &&
            Number.isFinite(Number.parseFloat(style.top)) &&
            bounds.width > 0 &&
            bounds.height > 0 &&
            bounds.left >= 0 &&
            bounds.top >= 0 &&
            bounds.right <= window.innerWidth &&
            bounds.bottom <= window.innerHeight
          )
        }),
      )
      .toBe(true)
    const pinnedGeometry = await settledQuestLinkGeometry()
    expect(pinnedGeometry).toEqual(focusedGeometry)
  })
}
