export const platformTextLayoutClearanceTolerance = 0.25

export function captureRestGeometry(): void {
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
    const nextSibling = element.nextElementSibling
    const nextElement =
      nextSibling && getComputedStyle(nextSibling).display === 'contents'
        ? nextSibling.firstElementChild
        : nextSibling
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

export function auditFocusedRing(clearanceMeasurementTolerance: number): {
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
    const stayingLine = focusedElement.matches('.fold__line--stays .fold__control')
      ? focusedElement
      : null
    const isLineScrolledPast =
      stayingLine !== null &&
      bounds.top - stayingLine.closest('.fold__line')!.getBoundingClientRect().top > 0.5
    const doesPassUnderLine = (element: Element): boolean =>
      isLineScrolledPast &&
      stayingLine.closest('.fold')!.contains(element) &&
      Boolean(stayingLine.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING)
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
        } else if (!isSameControlText && !doesPassUnderLine(textElement)) {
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
