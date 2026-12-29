/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  createRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type JSX,
  type ReactNode,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import { useTabFocusWrap } from '../../hooks'
import { altKeyLabel } from '../../lib/altKeyLabel'
import { SeparatedFacts } from '../SeparatedFacts'
import { openWikiCompareWindow } from '../../lib/wiki/pageLinks'
import { isTypingTarget } from '../../lib/isTypingTarget'
import { FixedBox, useFixedBox, subscribeToVisualViewport, type FixedRect } from '../fixedBox'
import './HoverCard.css'

interface CardEntry {
  id: number
  elementRef: RefObject<HTMLDivElement | null>
  anchorId: string | null
  anchorElement: HTMLElement | null
  controlTarget?: HTMLElement
  returnFocusElement?: HTMLElement
  placementElement?: HTMLElement
  kind: string
  depth: number
  anchorRect: FixedRect
  besideRect?: FixedRect
  getBesideElement?: (anchor: HTMLElement) => HTMLElement | null
  pointerOffsetX: number | null
  isRow: boolean
  openedBy: 'pointer' | 'focus'
  wasOpenedWithKeyboard: boolean
  isTappedOpen?: boolean
  placement?: 'beside'
  render: () => ReactNode
  prefetch?: () => Promise<unknown>
  isReady?: () => boolean
  isPinned: boolean
  isReleased?: boolean
  isLoading: boolean
}

interface CardContent {
  kind: string
  delayMs: number
  render: () => ReactNode
  prefetch?: () => Promise<unknown>
  isReady?: () => boolean
}

class CardIdentity {
  declare private readonly identity: void
}

export type HoverCard = CardIdentity & Readonly<CardContent>

export function createHoverCard(content: CardContent): HoverCard {
  return Object.assign(new CardIdentity(), content)
}

export interface HoverCardAnchoring {
  placement?: 'beside'
  isRow?: boolean
  getBesideElement?: (anchor: HTMLElement) => HTMLElement | null
  getFocusElement?: (name: HTMLElement) => HTMLElement | null
}

type RequestedCard = Omit<CardEntry, 'id' | 'elementRef' | 'isPinned' | 'isLoading'>

type CardOpenTrigger = 'list' | 'mouseEnter' | 'focus' | 'pin'

interface CardController {
  measureBox: () => FixedBox
  open: (entry: RequestedCard, delayMs: number, trigger: CardOpenTrigger) => void
  toggle: (entry: RequestedCard, click: { detail: number }) => void
  closeFrom: (depth: number) => void
  closeFocusOpenedFrom: (anchorId: string, depth: number, nextFocus: EventTarget | null) => void
  removeAnchor: (anchorId: string) => void
  clear: () => void
  controlCard: (anchorId: string) => (RequestedCard & { isPinned: boolean }) | undefined
  isMouseMove: (event: PointerEvent) => boolean
  dismiss: (anchorId: string) => boolean
  isInsideCardFrom: (owner: HTMLElement, target: EventTarget | null) => boolean
  isNavigationFocus: (target: EventTarget | null) => boolean
  isPinKeyTap: (event: KeyboardEvent) => boolean
  pinnedAnchorIds: ReadonlySet<string>
  openAnchorIds: ReadonlySet<string>
}

const ControllerContext = createContext<CardController | null>(null)
const DepthContext = createContext(0)
const WikiPageContext = createContext<((url: string | null) => void) | null>(null)
const NAVIGATION_KEYS = new Set([
  'Tab',
  'ArrowDown',
  'ArrowUp',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
])
const PIN_KEY = 'Alt'
const CARD_VIEWPORT_MARGIN = 8
const CARD_ANCHOR_GAP = 6
const CARD_ROW_HORIZONTAL_GAP = 8
const CARD_LOADING_GRACE_MS = 600
const CARD_SKIP_DELAY_MS = 300
const CARD_PREFETCH_INTENT_MS = 80
export const HINT_OPEN_DELAY_MS = 260
export const ROW_CARD_OPEN_DELAY_MS = 260
export const NESTED_CARD_OPEN_DELAY_MS = 120

interface PendingCard {
  entry: RequestedCard
  isPinned: boolean
  isDelayElapsed: boolean
  isPrefetchSettled: boolean
  hasLoadingGraceElapsed: boolean
  isPrefetchStarted: boolean
  openedCardId: number | null
  delayTimer: number | null
  loadingTimer: number | null
  prefetchTimer: number | null
}

function anchorIdsOf(cards: readonly CardEntry[]): ReadonlySet<string> {
  return new Set(cards.flatMap((card) => (card.anchorId ? [card.anchorId] : [])))
}

function isDetachedHint(card: RequestedCard): boolean {
  return card.kind === 'hint' && !card.anchorElement?.isConnected
}

function isHeldByTap(card: CardEntry): boolean {
  return Boolean(card.isTappedOpen) && !card.isPinned
}

function isPinKeyPressedAlone(event: KeyboardEvent): boolean {
  return (
    !event.isComposing &&
    event.key === PIN_KEY &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  )
}

function controlFocusAtPin(card: RequestedCard): HTMLElement | undefined {
  const focused = document.activeElement
  return card.controlTarget && focused instanceof HTMLElement ? focused : undefined
}

function restoreCardFocus({
  anchorElement,
  returnFocusElement,
}: Pick<CardEntry, 'anchorElement' | 'returnFocusElement'>): void {
  const target = returnFocusElement?.isConnected ? returnFocusElement : anchorElement
  if (target?.isConnected) target.focus({ preventScroll: true })
}

function topPinnableCardIndex(cards: readonly CardEntry[]): number {
  return cards.reduce((index, card, cardIndex) => (card.kind === 'hint' ? index : cardIndex), -1)
}

function isInsideCardStack(
  cards: readonly CardEntry[],
  depth: number,
  target: EventTarget | null,
): boolean {
  return (
    target instanceof Node &&
    cards.some((card) => card.depth >= depth && card.elementRef.current?.contains(target))
  )
}

function hasPinAtOrBelowDepth(cards: readonly CardEntry[], depth: number): boolean {
  return cards.some((card) => card.isPinned && card.depth >= depth)
}

function cardAnchorGap(isCapped: boolean, focusRingClearance: number): number {
  return isCapped ? Math.max(CARD_ANCHOR_GAP, focusRingClearance) : CARD_ANCHOR_GAP
}

export function positionedCard({
  anchorRect,
  besideRect,
  pointerX,
  cardWidth,
  cardHeight,
  viewportWidth,
  viewportHeight,
  isRow = false,
  shouldPreferRoomierSide = false,
  focusRingClearance = 0,
}: {
  anchorRect: FixedRect
  besideRect?: FixedRect
  pointerX: number | null
  cardWidth: number
  cardHeight: number
  viewportWidth: number
  viewportHeight: number
  isRow?: boolean
  shouldPreferRoomierSide?: boolean
  focusRingClearance?: number
}): { left: number; top: number; maxHeight?: number } {
  const margin = CARD_VIEWPORT_MARGIN
  if (isRow && pointerX === null && besideRect) {
    const right = besideRect.right + CARD_ROW_HORIZONTAL_GAP
    const left = besideRect.left - cardWidth - CARD_ROW_HORIZONTAL_GAP
    const besideLeft =
      right + cardWidth + margin <= viewportWidth ? right : left >= margin ? left : null
    if (besideLeft !== null) {
      const verticalPosition = positionedCard({
        anchorRect,
        pointerX: null,
        cardWidth,
        cardHeight,
        viewportWidth,
        viewportHeight,
        shouldPreferRoomierSide,
        focusRingClearance,
      })
      return { ...verticalPosition, left: besideLeft }
    }
  }
  const left = Math.max(
    margin,
    Math.min(
      isRow && pointerX !== null ? pointerX + 14 : anchorRect.left,
      viewportWidth - cardWidth - margin,
    ),
  )
  const canFitBelow = cardHeight <= viewportHeight - margin - anchorRect.bottom - CARD_ANCHOR_GAP
  const canFitAbove = cardHeight <= anchorRect.top - CARD_ANCHOR_GAP - margin
  const gap = cardAnchorGap(!canFitBelow && !canFitAbove, focusRingClearance)
  const below = anchorRect.bottom + gap
  const availableBelow = viewportHeight - margin - below
  const availableAbove = anchorRect.top - gap - margin
  const isBelow = shouldPreferRoomierSide
    ? availableBelow >= availableAbove
    : canFitBelow || (!canFitAbove && availableBelow >= availableAbove)
  const maxHeight =
    canFitBelow || canFitAbove
      ? undefined
      : Math.max(0, Math.min(isBelow ? availableBelow : availableAbove, viewportHeight * 0.7))
  const displayedHeight = maxHeight === undefined ? cardHeight : Math.min(cardHeight, maxHeight)
  return {
    left,
    top: isBelow ? below : anchorRect.top - gap - displayedHeight,
    ...(maxHeight === undefined ? {} : { maxHeight }),
  }
}

function hoverCardWidth(viewportWidth: number): number {
  return Math.max(0, Math.min(420, viewportWidth - CARD_VIEWPORT_MARGIN * 2))
}

function documentBox(): FixedBox {
  return new FixedBox(null)
}

function useCardWidth(measureBox: () => FixedBox): number {
  const getWidth = (): number => hoverCardWidth(measureBox().width)
  return useSyncExternalStore(subscribeToViewportResize, getWidth, getWidth)
}

function subscribeToViewportResize(onResize: () => void): () => void {
  window.addEventListener('resize', onResize)
  return () => window.removeEventListener('resize', onResize)
}

export function positionedCardBeside(
  horizontalAnchorRect: FixedRect,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
  verticalAnchorRect: FixedRect = horizontalAnchorRect,
): { left: number; top: number } | null {
  const width = hoverCardWidth(viewportWidth)
  const margin = CARD_VIEWPORT_MARGIN
  const right = horizontalAnchorRect.right + margin
  const left = horizontalAnchorRect.left - width - margin
  const cardLeft = right + width + margin <= viewportWidth ? right : left >= margin ? left : null
  if (cardLeft === null) return null
  const displayedHeight = Math.min(height, viewportHeight * 0.7)
  return {
    left: cardLeft,
    top: Math.max(
      margin,
      Math.min(verticalAnchorRect.top, viewportHeight - displayedHeight - margin),
    ),
  }
}

function besideRowRect(
  box: FixedBox,
  anchorRect: FixedRect,
  row: HTMLElement,
  getBesideElement?: HoverCardAnchoring['getBesideElement'],
): FixedRect {
  const beside = getBesideElement?.(row)
  return beside ? box.rect(beside.getBoundingClientRect()) : anchorRect
}

function hasRectChanged(previous: DOMRect, current: DOMRect): boolean {
  return (
    previous.left !== current.left ||
    previous.top !== current.top ||
    previous.width !== current.width ||
    previous.height !== current.height
  )
}

function viewportCappedPosition(
  position: { left: number; top: number; maxHeight?: number },
  viewportHeight: number,
): { left: number; top: number; maxHeight: number } {
  return {
    ...position,
    maxHeight: Math.min(
      position.maxHeight ?? Infinity,
      Math.max(0, viewportHeight - position.top - CARD_VIEWPORT_MARGIN),
    ),
  }
}

function nearestScrollContainer(element: HTMLElement): HTMLElement {
  for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
    const style = window.getComputedStyle(ancestor)
    if (/(auto|scroll|overlay)/.test(`${style.overflowX} ${style.overflowY}`)) return ancestor
  }
  return document.body
}

export function useHoverCardWikiPage(url: string | null): void {
  const setWikiPage = useContext(WikiPageContext)
  useLayoutEffect(() => {
    if (!setWikiPage || !url) return
    setWikiPage(url)
    return () => setWikiPage(null)
  }, [setWikiPage, url])
}

export function HoverCardKeys({
  isPinned,
  hasWikiPage = false,
  className,
}: {
  isPinned: boolean
  hasWikiPage?: boolean
  className?: string
}): JSX.Element {
  const pinKey = altKeyLabel()
  return (
    <span
      className={`hover-card-keys${isPinned ? ' hover-card-keys--pinned' : ''}${className ? ` ${className}` : ''}`}
    >
      {isPinned ? (
        <SeparatedFacts facts={[hasWikiPage && 'W wiki', `${pinKey} unpin`, 'Esc close']} />
      ) : (
        `${pinKey} to pin`
      )}
    </span>
  )
}

function CardLayer({
  card,
  isTopPinnedCard,
  closeIfOutside,
}: {
  closeIfOutside: (id: number, depth: number, target: EventTarget | null) => void
  card: CardEntry
  isTopPinnedCard: boolean
}): JSX.Element {
  const [wikiPage, setWikiPage] = useState<string | null>(null)
  function openWikiOnKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (
      !isTopPinnedCard ||
      !wikiPage ||
      event.key.toLowerCase() !== 'w' ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.repeat ||
      event.nativeEvent.isComposing ||
      isTypingTarget(event.target) ||
      !event.currentTarget.contains(document.activeElement)
    )
      return
    event.preventDefault()
    openWikiCompareWindow(wikiPage)
  }
  const { elementRef, anchorElement, returnFocusElement } = card
  const contentRef = useRef<HTMLDivElement>(null)
  const measureBox = useContext(ControllerContext)?.measureBox ?? documentBox
  const width = useCardWidth(measureBox)
  const [focusRingClearance] = useState(() => {
    const style = window.getComputedStyle(document.documentElement)
    return (
      (Number.parseFloat(style.getPropertyValue('--focus-ring-vertical-reach')) || 0) +
      (Number.parseFloat(style.getPropertyValue('--focus-ring-neighbour-clearance')) || 0)
    )
  })
  useTabFocusWrap(elementRef, isTopPinnedCard)
  const isFixed = card.isPinned || card.isReleased
  const hasFocusedPinnedCard = useRef(false)
  const [position, setPosition] = useState<{
    left: number
    top: number
    maxHeight?: number
  } | null>(null)
  const placedPosition = useRef<typeof position>(null)
  const cardPosition = useCallback(
    (box: FixedBox, { width, height }: { width: number; height: number }) => {
      const placementElement = card.placementElement ?? card.anchorElement
      const anchorRect =
        !card.isPinned && placementElement?.isConnected
          ? box.rect(placementElement.getBoundingClientRect())
          : card.anchorRect
      if (card.placement === 'beside')
        return positionedCardBeside(anchorRect, height, box.width, box.height)
      const besideRect =
        !card.isPinned &&
        card.isRow &&
        card.pointerOffsetX === null &&
        card.anchorElement?.isConnected
          ? besideRowRect(box, anchorRect, card.anchorElement, card.getBesideElement)
          : card.besideRect
      return positionedCard({
        anchorRect,
        besideRect,
        pointerX: card.pointerOffsetX === null ? null : anchorRect.left + card.pointerOffsetX,
        cardWidth: width,
        cardHeight: height,
        viewportWidth: box.width,
        viewportHeight: box.height,
        isRow: card.isRow,
        shouldPreferRoomierSide: card.isLoading,
        focusRingClearance,
      })
    },
    [card, focusRingClearance],
  )
  const positionCard = useCallback(() => {
    if (isFixed && placedPosition.current) return
    const element = elementRef.current
    const content = contentRef.current
    if (!element || !content) return
    const style = window.getComputedStyle(element)
    const verticalChrome =
      (Number.parseFloat(style.paddingTop) || 0) +
      (Number.parseFloat(style.paddingBottom) || 0) +
      (Number.parseFloat(style.borderTopWidth) || 0) +
      (Number.parseFloat(style.borderBottomWidth) || 0)
    const box = measureBox()
    const cardPlacement = cardPosition(box, {
      width: element.getBoundingClientRect().width,
      height: content.getBoundingClientRect().height + verticalChrome,
    })
    const nextPosition: typeof position =
      isFixed && cardPlacement ? viewportCappedPosition(cardPlacement, box.height) : cardPlacement
    const previousPosition = placedPosition.current
    if (
      previousPosition?.left === nextPosition?.left &&
      previousPosition?.top === nextPosition?.top &&
      previousPosition?.maxHeight === nextPosition?.maxHeight
    )
      return
    placedPosition.current = nextPosition
    setPosition(nextPosition)
  }, [cardPosition, elementRef, isFixed, measureBox])
  const positionElement = useCallback(
    (element: HTMLDivElement | null) => {
      elementRef.current = element
      if (element) positionCard()
    },
    [elementRef, positionCard],
  )
  useLayoutEffect(() => {
    positionCard()
  })
  useLayoutEffect(() => {
    if (!isFixed || !placedPosition.current) return
    const cappedPosition = viewportCappedPosition(placedPosition.current, measureBox().height)
    placedPosition.current = cappedPosition
    setPosition(cappedPosition)
  }, [isFixed, measureBox])
  useEffect(() => {
    const placementElement = card.placementElement ?? card.anchorElement
    const element = elementRef.current
    const content = contentRef.current
    if (isFixed || !placementElement || !element || !content) return
    const anchorElement = placementElement
    const besideElement =
      card.isRow && card.pointerOffsetX === null
        ? (card.getBesideElement?.(card.anchorElement ?? anchorElement) ?? null)
        : null
    let frameId: number | null = null
    let shouldForcePosition = false
    let previousAnchorRect = anchorElement.getBoundingClientRect()
    let previousBesideRect = besideElement?.getBoundingClientRect() ?? null
    function queuePosition(shouldForce = false): void {
      shouldForcePosition ||= shouldForce
      if (frameId !== null) return
      frameId = window.requestAnimationFrame(() => {
        frameId = null
        const isForced = shouldForcePosition
        shouldForcePosition = false
        const anchorRect = anchorElement.getBoundingClientRect()
        const besideRect = besideElement?.getBoundingClientRect() ?? null
        if (
          isForced ||
          hasRectChanged(previousAnchorRect, anchorRect) ||
          (previousBesideRect !== null && besideRect !== null
            ? hasRectChanged(previousBesideRect, besideRect)
            : previousBesideRect !== besideRect)
        )
          positionCard()
        previousAnchorRect = anchorRect
        previousBesideRect = besideRect
      })
    }
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver((entries) => {
            if (entries.some((entry) => entry.target === element || entry.target === content))
              positionCard()
            else queuePosition()
          })
    if (observer) {
      observer.observe(element)
      observer.observe(content)
      observer.observe(anchorElement)
      if (besideElement) observer.observe(besideElement)
      for (let ancestor = anchorElement.parentElement; ancestor; ancestor = ancestor.parentElement)
        observer.observe(ancestor)
    }
    const scrollContainer = nearestScrollContainer(anchorElement)
    const mutationObserver = new MutationObserver((mutations) => {
      if (
        mutations.some((mutation) => {
          const target =
            mutation.target instanceof Element ? mutation.target : mutation.target.parentElement
          const targetCard = target?.closest<HTMLElement>('[data-hover-card]')
          if (targetCard && !targetCard.contains(anchorElement)) return false
          if (mutation.type !== 'childList' || target !== document.body) return true
          const changedNodes = [...mutation.addedNodes, ...mutation.removedNodes]
          return changedNodes.some(
            (node) => !(node instanceof HTMLElement && node.matches('[data-hover-card]')),
          )
        })
      )
        queuePosition()
    })
    mutationObserver.observe(scrollContainer, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    })
    const onScroll = (): void => queuePosition()
    const onViewportResize = (): void => queuePosition(true)
    const unsubscribe = subscribeToVisualViewport(onViewportResize)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onViewportResize)
    return () => {
      observer?.disconnect()
      mutationObserver.disconnect()
      if (frameId !== null) window.cancelAnimationFrame(frameId)
      unsubscribe()
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onViewportResize)
    }
  }, [card, elementRef, isFixed, positionCard])
  useLayoutEffect(() => {
    if (!card.isPinned) {
      hasFocusedPinnedCard.current = false
      return
    }
    if (!position || hasFocusedPinnedCard.current) return
    const cardElement = elementRef.current
    if (!cardElement) return
    cardElement.focus({ preventScroll: true })
    hasFocusedPinnedCard.current = true
  }, [card.isPinned, elementRef, position])
  useLayoutEffect(() => {
    if (!card.isPinned) return
    const cardElement = elementRef.current
    return () => {
      if (cardElement?.contains(document.activeElement))
        restoreCardFocus({ anchorElement, returnFocusElement })
    }
  }, [anchorElement, returnFocusElement, card.isPinned, elementRef])
  useLayoutEffect(() => {
    if (!card.isReleased) return
    const anchor = card.placementElement ?? card.anchorElement
    const hoveredAnchor = anchor?.matches(':hover') ? anchor : null
    if (
      card.wasOpenedWithKeyboard &&
      card.anchorElement?.isConnected &&
      !elementRef.current?.matches(':hover')
    )
      return
    function closeOnExit(event: MouseEvent): void {
      if (!hoveredAnchor?.contains(event.target as Node))
        closeIfOutside(card.id, card.depth, event.target)
    }
    document.addEventListener('mousemove', closeOnExit, true)
    document.documentElement.addEventListener('mouseleave', closeOnExit)
    return () => {
      document.removeEventListener('mousemove', closeOnExit, true)
      document.documentElement.removeEventListener('mouseleave', closeOnExit)
    }
  }, [
    card.isReleased,
    card.wasOpenedWithKeyboard,
    card.id,
    card.depth,
    card.placementElement,
    card.anchorElement,
    elementRef,
    closeIfOutside,
  ])
  return (
    <DepthContext.Provider value={card.depth + 1}>
      <div
        ref={positionElement}
        onKeyDown={openWikiOnKeyDown}
        role={card.kind === 'hint' ? 'tooltip' : 'dialog'}
        tabIndex={isFixed ? -1 : undefined}
        data-hover-card=""
        data-kind={card.kind}
        data-depth={card.depth}
        className={`hover-card${card.kind === 'hint' ? ' hover-card--hint' : ''}${card.isPinned ? ' hover-card--pinned' : card.isReleased ? ' hover-card--released' : ''}`}
        style={{
          width: card.kind === 'hint' ? undefined : width,
          ...(position ?? { visibility: 'hidden' }),
          zIndex: 300 + card.depth,
        }}
      >
        {card.kind !== 'hint' && (
          <HoverCardKeys
            className="hover-card__pin-status"
            isPinned={card.isPinned}
            hasWikiPage={Boolean(wikiPage)}
          />
        )}
        <div ref={contentRef} className="hover-card__content">
          <WikiPageContext value={setWikiPage}>{card.render()}</WikiPageContext>
        </div>
      </div>
    </DepthContext.Provider>
  )
}

export function HoverCardPreview({ children }: { children: ReactNode }): JSX.Element {
  const measureBox = useContext(ControllerContext)?.measureBox ?? documentBox
  const width = useCardWidth(measureBox)
  return (
    <DepthContext.Provider value={1}>
      <div
        data-hover-card=""
        data-kind="preview"
        data-depth={0}
        className="hover-card hover-card--preview"
        style={{ width }}
      >
        <div className="hover-card__content">{children}</div>
      </div>
    </DepthContext.Provider>
  )
}

export function HoverCardProvider({ children }: { children: ReactNode }): JSX.Element {
  const { probe, measure: measureBox } = useFixedBox()
  const hasParentProvider = useContext(ControllerContext) !== null
  const [cards, setCards] = useState<CardEntry[]>([])
  const cardsRef = useRef(cards)
  const previousCardsRef = useRef(cards)
  const recentlyClosedAt = useRef(new Map<number, number>())
  const pendingCard = useRef<PendingCard | null>(null)
  const pendingAnchorId = useRef<string | null>(null)
  const pendingAnchorElement = useRef<HTMLElement | null>(null)
  const pendingOpenedBy = useRef<CardEntry['openedBy'] | null>(null)
  const isNavigationKeyPending = useRef(false)
  const navigationFocusedElement = useRef<EventTarget | null>(null)
  const navigationKeyTimer = useRef<number | null>(null)
  const dismissedFocusAnchor = useRef<HTMLElement | null>(null)
  const cardToPin = useRef<CardEntry | null>(null)
  const isPinKeyHeldAlone = useRef(false)
  const pinKeyTap = useRef<KeyboardEvent | null>(null)
  const nextId = useRef(0)
  const anchorIdsOpenAtPress = useRef<ReadonlySet<string>>(new Set())
  const isTappingPointerInUse = useRef(false)
  const isInsideCardFrom = useCallback<CardController['isInsideCardFrom']>((owner, target) => {
    const stack = cardsRef.current
    const root = stack.find((card) => owner.contains(card.anchorElement))
    return !!root && isInsideCardStack(stack, root.depth, target)
  }, [])
  const isNavigationFocus = useCallback(
    (target: EventTarget | null) => target !== null && navigationFocusedElement.current === target,
    [],
  )
  const isPinKeyTap = useCallback((event: KeyboardEvent) => pinKeyTap.current === event, [])
  const cancelPending = useCallback(() => {
    const pending = pendingCard.current
    if (pending && pending.delayTimer !== null) window.clearTimeout(pending.delayTimer)
    if (pending && pending.loadingTimer !== null) window.clearTimeout(pending.loadingTimer)
    if (pending && pending.prefetchTimer !== null) window.clearTimeout(pending.prefetchTimer)
    pendingCard.current = null
    pendingAnchorId.current = null
    pendingAnchorElement.current = null
    pendingOpenedBy.current = null
  }, [])
  const showPendingCard = useCallback(
    (pending: PendingCard) => {
      if (pendingCard.current !== pending) return
      if (isDetachedHint(pending.entry)) return cancelPending()
      if (
        !pending.isDelayElapsed ||
        (!pending.isPrefetchSettled && !pending.hasLoadingGraceElapsed)
      )
        return
      if (pending.openedCardId === null) {
        const openedCard = {
          ...pending.entry,
          id: ++nextId.current,
          elementRef: createRef<HTMLDivElement>(),
          isPinned: pending.isPinned,
          isLoading: !pending.isPrefetchSettled,
        }
        pending.openedCardId = openedCard.id
        if (openedCard.isPinned) cardToPin.current = openedCard
        setCards((current) =>
          hasPinAtOrBelowDepth(current, openedCard.depth)
            ? current
            : [...current.slice(0, openedCard.depth), openedCard],
        )
      } else if (pending.isPrefetchSettled) {
        setCards((current) =>
          current.map((card) =>
            card.id === pending.openedCardId ? { ...card, isLoading: false } : card,
          ),
        )
      }
      if (pending.isPrefetchSettled) {
        cancelPending()
      }
    },
    [cancelPending],
  )
  const startPendingPrefetch = useCallback(
    (pending: PendingCard) => {
      if (pendingCard.current !== pending || pending.isPrefetchStarted || !pending.entry.prefetch)
        return
      pending.isPrefetchStarted = true
      if (pending.prefetchTimer !== null) window.clearTimeout(pending.prefetchTimer)
      pending.prefetchTimer = null
      try {
        Promise.resolve(pending.entry.prefetch()).then(
          () => {
            pending.isPrefetchSettled = true
            showPendingCard(pending)
          },
          () => {
            pending.isPrefetchSettled = true
            showPendingCard(pending)
          },
        )
      } catch {
        pending.isPrefetchSettled = true
        showPendingCard(pending)
      }
    },
    [showPendingCard],
  )
  const startPendingLoadingGrace = useCallback(
    (pending: PendingCard) => {
      if (pendingCard.current !== pending || pending.isPrefetchSettled) return
      if (pending.loadingTimer !== null) return
      pending.loadingTimer = window.setTimeout(() => {
        pending.hasLoadingGraceElapsed = true
        showPendingCard(pending)
      }, CARD_LOADING_GRACE_MS)
    },
    [showPendingCard],
  )
  const queueCard = useCallback(
    (entry: RequestedCard, isPinned: boolean): PendingCard => {
      cancelPending()
      pendingAnchorId.current = entry.anchorId
      pendingAnchorElement.current = entry.anchorElement
      pendingOpenedBy.current = entry.openedBy
      const pending: PendingCard = {
        entry,
        isPinned,
        isDelayElapsed: false,
        isPrefetchSettled: !entry.prefetch || Boolean(entry.isReady?.()),
        hasLoadingGraceElapsed: false,
        isPrefetchStarted: false,
        openedCardId: null,
        delayTimer: null,
        loadingTimer: null,
        prefetchTimer: null,
      }
      pendingCard.current = pending
      return pending
    },
    [cancelPending],
  )
  const open = useCallback<CardController['open']>(
    (entry, delayMs, trigger) => {
      if (
        trigger !== 'mouseEnter' &&
        trigger !== 'list' &&
        dismissedFocusAnchor.current === entry.anchorElement
      )
        return
      if (pendingCard.current?.isPinned) return
      const isPinned = trigger === 'pin'
      if (isPinned && hasPinAtOrBelowDepth(cardsRef.current, entry.depth)) return
      const hasVisibleCardAtDepth = cardsRef.current.some(
        (card) => card.depth === entry.depth && card.kind !== 'hint',
      )
      const lastClosedAt = recentlyClosedAt.current.get(entry.depth)
      const shouldSkipDelay =
        entry.kind !== 'hint' &&
        (hasVisibleCardAtDepth ||
          (lastClosedAt !== undefined && Date.now() - lastClosedAt < CARD_SKIP_DELAY_MS))
      const pending = queueCard(entry, isPinned)
      pending.delayTimer = window.setTimeout(
        () => {
          pending.isDelayElapsed = true
          showPendingCard(pending)
          startPendingLoadingGrace(pending)
        },
        shouldSkipDelay ? 0 : delayMs,
      )
      if (entry.prefetch) {
        if (isPinned) startPendingPrefetch(pending)
        else
          pending.prefetchTimer = window.setTimeout(
            () => startPendingPrefetch(pending),
            CARD_PREFETCH_INTENT_MS,
          )
      }
    },
    [queueCard, showPendingCard, startPendingLoadingGrace, startPendingPrefetch],
  )
  const openAtOnce = useCallback(
    (entry: RequestedCard) => {
      dismissedFocusAnchor.current = null
      const pending = queueCard(entry, false)
      pending.isDelayElapsed = true
      pending.hasLoadingGraceElapsed = true
      startPendingPrefetch(pending)
      showPendingCard(pending)
    },
    [queueCard, showPendingCard, startPendingPrefetch],
  )
  const closeReleasedCardIfOutside = useCallback(
    (id: number, depth: number, target: EventTarget | null) => {
      if (isInsideCardStack(cardsRef.current, depth, target)) return
      const pending = pendingCard.current
      if (pending && (pending.openedCardId === id || pending.entry.depth > depth)) cancelPending()
      setCards((current) => {
        const index = current.findIndex((card) => card.id === id)
        return index < 0 ? current : current.slice(0, index)
      })
    },
    [cancelPending],
  )
  const closeCardOf = useCallback(
    (anchorId: string) => {
      cancelPending()
      const card = cardsRef.current.find((card) => card.anchorId === anchorId)
      setCards((current) => {
        const index = current.findIndex((card) => card.anchorId === anchorId)
        return index < 0 ? current : current.slice(0, index)
      })
      if (card?.isPinned) restoreCardFocus(card)
    },
    [cancelPending],
  )
  const toggle = useCallback(
    (entry: RequestedCard, click: { detail: number }) => {
      if (entry.anchorId === null) return
      const isOpen = cardsRef.current.some((card) => card.anchorId === entry.anchorId)
      const isPress = click.detail > 0
      const wasOpen = isPress ? anchorIdsOpenAtPress.current.has(entry.anchorId) : isOpen
      const isTappedOpen = isPress && isTappingPointerInUse.current
      if (wasOpen) closeCardOf(entry.anchorId)
      else if (!isOpen || isTappedOpen) openAtOnce({ ...entry, isTappedOpen })
    },
    [closeCardOf, openAtOnce],
  )
  useLayoutEffect(() => {
    const previousCards = previousCardsRef.current
    for (const card of previousCards) {
      if (card.kind !== 'hint' && !cards.some((current) => current.id === card.id))
        recentlyClosedAt.current.set(card.depth, Date.now())
    }
    previousCardsRef.current = cards
    cardsRef.current = cards
  }, [cards])
  const closeFrom = useCallback(
    (depth: number) => {
      if (!pendingCard.current?.isPinned) cancelPending()
      setCards((current) => current.filter((card) => card.depth < depth || card.isPinned))
    },
    [cancelPending],
  )
  const closeFocusOpenedFrom = useCallback(
    (anchorId: string, depth: number, nextFocus: EventTarget | null) => {
      const stack = cardsRef.current
      if (
        stack.some((card) => card.anchorId === anchorId && card.isReleased) &&
        isInsideCardStack(stack, depth, nextFocus)
      )
        return
      if (
        pendingAnchorId.current === anchorId &&
        pendingOpenedBy.current === 'focus' &&
        !pendingCard.current?.isPinned
      )
        cancelPending()
      setCards((current) => {
        const focusedCard = current.find(
          (card) => card.anchorId === anchorId && card.depth === depth && card.openedBy === 'focus',
        )
        if (!focusedCard) return current
        if (focusedCard.isReleased && current.some((card) => card.isPinned && card.depth > depth))
          return current
        return current.filter((card) => card.depth < depth || card.isPinned)
      })
    },
    [cancelPending],
  )
  const removeAnchor = useCallback(
    (anchorId: string) => {
      if (pendingAnchorId.current === anchorId) cancelPending()
      setCards((current) => {
        const index = current.findIndex((card) => card.anchorId === anchorId && !card.isPinned)
        return index < 0 ? current : current.slice(0, index)
      })
    },
    [cancelPending],
  )
  const clear = useCallback(() => {
    cancelPending()
    setCards([])
  }, [cancelPending])
  const controlCard = useCallback((anchorId: string) => {
    const pending = pendingCard.current
    if (pending?.entry.anchorId === anchorId && pending.openedCardId === null)
      return { ...pending.entry, isPinned: pending.isPinned }
    return cardsRef.current.find((card) => card.anchorId === anchorId)
  }, [])
  const mouseMoves = useRef(new WeakSet<PointerEvent>())
  useEffect(() => {
    let last: { x: number; y: number } | undefined
    function recordMovement(event: PointerEvent): void {
      if (event.pointerType !== 'mouse') return
      const { clientX: x, clientY: y } = event
      if (last?.x === x && last.y === y) return
      last = { x, y }
      mouseMoves.current.add(event)
    }
    window.addEventListener('pointermove', recordMovement, true)
    return () => window.removeEventListener('pointermove', recordMovement, true)
  }, [])
  const dismiss = useCallback(
    (anchorId: string): boolean => {
      const index = cards.findIndex((card) => card.anchorId === anchorId)
      if (index < 0) return false
      const card = cards[index]
      cancelPending()
      dismissedFocusAnchor.current = card.openedBy === 'focus' ? card.anchorElement : null
      setCards((current) => current.slice(0, index))
      if (card.isPinned) restoreCardFocus(card)
      return true
    },
    [cards, cancelPending],
  )
  useLayoutEffect(() => {
    cardToPin.current = null
    function onKeyDown(event: KeyboardEvent): void {
      if (navigationKeyTimer.current !== null) window.clearTimeout(navigationKeyTimer.current)
      navigationFocusedElement.current = null
      isNavigationKeyPending.current = NAVIGATION_KEYS.has(event.key)
      if (isNavigationKeyPending.current)
        navigationKeyTimer.current = window.setTimeout(() => {
          isNavigationKeyPending.current = false
          navigationKeyTimer.current = null
        }, 0)
      else navigationKeyTimer.current = null
      if (event.key !== PIN_KEY || !event.repeat)
        isPinKeyHeldAlone.current = isPinKeyPressedAlone(event)
      const pending = pendingCard.current
      const hasPinnableCard =
        topPinnableCardIndex(cards) >= 0 || (pending !== null && pending.entry.kind !== 'hint')
      if (isPinKeyHeldAlone.current && hasPinnableCard) event.preventDefault()
      if (event.key === 'Escape') {
        const focusedElement = document.activeElement
        const isFocusInsideDetailPane =
          focusedElement instanceof Element && Boolean(focusedElement.closest('[data-detail-pane]'))
        if (isFocusInsideDetailPane && isTypingTarget(event.target)) return
        if (!event.defaultPrevented && isFocusInsideDetailPane && cards.length > 0) {
          const topCard = cards[cards.length - 1]
          event.preventDefault()
          if (topCard.kind !== 'hint') event.stopImmediatePropagation()
          cancelPending()
          cardToPin.current = null
          if (topCard.anchorElement?.contains(focusedElement))
            dismissedFocusAnchor.current = topCard.anchorElement
          setCards((current) => current.slice(0, -1))
          return
        }
        const requestedPinnedCard = cardToPin.current
        const topFixedCardIndex = cards.reduce(
          (index, card, cardIndex) => (card.isPinned || card.isReleased ? cardIndex : index),
          -1,
        )
        if (pending?.openedCardId === null && (pending.isPinned || pending.entry.isReleased)) {
          event.preventDefault()
          event.stopImmediatePropagation()
          cancelPending()
          if (pending.entry.openedBy === 'focus')
            dismissedFocusAnchor.current = pending.entry.anchorElement
          return
        }
        if (requestedPinnedCard || topFixedCardIndex >= 0) {
          const fixedCard = requestedPinnedCard ?? cards[topFixedCardIndex]
          event.preventDefault()
          event.stopImmediatePropagation()
          cancelPending()
          cardToPin.current = null
          setCards((current) => {
            const fixedCardIndex = current.findIndex((card) => card.id === fixedCard.id)
            return fixedCardIndex < 0 ? current : current.slice(0, fixedCardIndex)
          })
          if (fixedCard.isReleased && fixedCard.openedBy === 'focus')
            dismissedFocusAnchor.current = fixedCard.anchorElement
          restoreCardFocus(fixedCard)
        } else {
          const focusedCardIndex = cards.reduce(
            (index, card, cardIndex) =>
              card.anchorElement?.contains(focusedElement) &&
              (card.openedBy === 'focus' || card.anchorElement.matches('.ledger-row'))
                ? cardIndex
                : index,
            -1,
          )
          if (focusedCardIndex < 0) {
            const pendingAnchor = pendingAnchorElement.current
            if (pendingAnchor?.contains(document.activeElement)) {
              cancelPending()
              if (!isFocusInsideDetailPane) {
                event.preventDefault()
                event.stopImmediatePropagation()
                dismissedFocusAnchor.current = pendingAnchor
              }
            }
            return
          }
          const focusedCard = cards[focusedCardIndex]
          if (focusedCard.kind !== 'hint') {
            event.preventDefault()
            event.stopImmediatePropagation()
          }
          cancelPending()
          dismissedFocusAnchor.current = focusedCard.anchorElement
          setCards((current) => current.slice(0, focusedCardIndex))
        }
      }
    }
    function onKeyUp(event: KeyboardEvent): void {
      const isPinKeyReleasedAlone = event.key === PIN_KEY && isPinKeyHeldAlone.current
      forgetHeldPinKey()
      if (!isPinKeyReleasedAlone || !isPinKeyPressedAlone(event)) return
      pinKeyTap.current = event
      const topCard = cards[topPinnableCardIndex(cards)]
      const pending = pendingCard.current
      if (
        pending &&
        pending.entry.kind !== 'hint' &&
        pending.openedCardId === null &&
        (!topCard || pending.entry.depth > topCard.depth)
      ) {
        event.preventDefault()
        event.stopImmediatePropagation()
        pending.isPinned = !pending.isPinned
        pending.entry.isReleased = !pending.isPinned
        if (!pending.isPinned) return
        pending.entry.returnFocusElement = controlFocusAtPin(pending.entry)
        if (pending.delayTimer !== null) window.clearTimeout(pending.delayTimer)
        pending.delayTimer = null
        pending.isDelayElapsed = true
        startPendingPrefetch(pending)
        showPendingCard(pending)
        startPendingLoadingGrace(pending)
        return
      }
      if (!topCard || topCard.isPinned) return
      event.preventDefault()
      event.stopImmediatePropagation()
      const pin = {
        isPinned: true,
        isReleased: false,
        returnFocusElement: controlFocusAtPin(topCard),
      }
      cardToPin.current = { ...topCard, ...pin }
      if (pending?.openedCardId === topCard.id) pending.isPinned = true
      setCards((current) =>
        current.map((card) => (card.id === topCard.id ? { ...card, ...pin } : card)),
      )
    }
    function unpinOnUnusedTap(event: KeyboardEvent): void {
      if (pinKeyTap.current !== event) return
      const topCard = cards[topPinnableCardIndex(cards)]
      if (!topCard?.isPinned) return
      event.preventDefault()
      const pending = pendingCard.current
      restoreCardFocus(topCard)
      if (pending?.openedCardId === topCard.id) pending.isPinned = false
      else cancelPending()
      setCards((current) =>
        current
          .filter((card) => card.depth <= topCard.depth)
          .map((card) =>
            card.id === topCard.id ? { ...card, isPinned: false, isReleased: true } : card,
          ),
      )
    }
    function forgetHeldPinKey(): void {
      isPinKeyHeldAlone.current = false
    }
    function onFocusIn(event: FocusEvent): void {
      navigationFocusedElement.current = isNavigationKeyPending.current ? event.target : null
      isNavigationKeyPending.current = false
      if (navigationKeyTimer.current !== null) window.clearTimeout(navigationKeyTimer.current)
      navigationKeyTimer.current =
        navigationFocusedElement.current === null
          ? null
          : window.setTimeout(() => {
              navigationFocusedElement.current = null
              navigationKeyTimer.current = null
            }, 0)
    }
    function onPointerDown(): void {
      anchorIdsOpenAtPress.current = anchorIdsOf(cards)
      forgetHeldPinKey()
      isNavigationKeyPending.current = false
      navigationFocusedElement.current = null
      if (navigationKeyTimer.current !== null) window.clearTimeout(navigationKeyTimer.current)
      navigationKeyTimer.current = null
    }
    function onMouseDown(event: globalThis.MouseEvent): void {
      const clickedCard =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>('[data-hover-card]')
          : null
      if (clickedCard) {
        cancelPending()
        const clickedCardDepth = Number(clickedCard.dataset.depth)
        setCards((current) =>
          current.some((card) => card.depth > clickedCardDepth)
            ? current.filter((card) => card.depth <= clickedCardDepth)
            : current,
        )
      } else if (cards.some((card) => card.isPinned) || pendingCard.current?.isPinned) {
        cancelPending()
        setCards((current) => {
          const pinnedIndex = current.findIndex((card) => card.isPinned)
          return pinnedIndex < 0 ? current : current.slice(0, pinnedIndex)
        })
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('keyup', onKeyUp, true)
    document.addEventListener('keyup', unpinOnUnusedTap)
    document.addEventListener('wheel', forgetHeldPinKey, { capture: true, passive: true })
    window.addEventListener('blur', forgetHeldPinKey)
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('mousedown', onMouseDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('keyup', onKeyUp, true)
      document.removeEventListener('keyup', unpinOnUnusedTap)
      document.removeEventListener('wheel', forgetHeldPinKey, { capture: true })
      window.removeEventListener('blur', forgetHeldPinKey)
      document.removeEventListener('focusin', onFocusIn, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('mousedown', onMouseDown, true)
    }
  }, [cards, cancelPending, showPendingCard, startPendingLoadingGrace, startPendingPrefetch])

  useEffect(() => {
    function notePointer({ pointerType }: PointerEvent): void {
      isTappingPointerInUse.current = pointerType === 'touch' || pointerType === 'pen'
    }
    function closeTappedOpen(): void {
      setCards((current) =>
        current.some(isHeldByTap) ? current.filter((card) => !isHeldByTap(card)) : current,
      )
    }
    let lastMousePosition: { x: number; y: number } | undefined
    function noteMousePosition(event: MouseEvent): void {
      lastMousePosition = { x: event.clientX, y: event.clientY }
      const pending = pendingCard.current
      if (pending?.openedCardId !== null || !pending.entry.isReleased) return
      const { wasOpenedWithKeyboard, placementElement, anchorElement } = pending.entry
      if (
        !wasOpenedWithKeyboard &&
        !(placementElement ?? anchorElement)?.contains(event.target as Node)
      )
        cancelPending()
    }
    function dropHoverOfUnmovedMouse(event: globalThis.MouseEvent): void {
      if (
        lastMousePosition?.x === event.clientX &&
        lastMousePosition.y === event.clientY &&
        (pendingCard.current?.entry.isReleased || cardsRef.current.some((card) => card.isReleased))
      )
        event.stopPropagation()
      if (isTappingPointerInUse.current && cardsRef.current.some(isHeldByTap))
        event.stopPropagation()
    }
    const pointerEvents = ['pointerover', 'pointerout', 'pointerdown'] as const
    const hoverEvents = ['mouseover', 'mouseout'] as const
    for (const type of pointerEvents) document.addEventListener(type, notePointer, true)
    for (const type of hoverEvents) document.addEventListener(type, dropHoverOfUnmovedMouse, true)
    document.addEventListener('pointerup', closeTappedOpen, true)
    document.addEventListener('mousemove', noteMousePosition, true)
    document.documentElement.addEventListener('mouseleave', noteMousePosition)
    return () => {
      for (const type of pointerEvents) document.removeEventListener(type, notePointer, true)
      for (const type of hoverEvents)
        document.removeEventListener(type, dropHoverOfUnmovedMouse, true)
      document.removeEventListener('pointerup', closeTappedOpen, true)
      document.removeEventListener('mousemove', noteMousePosition, true)
      document.documentElement.removeEventListener('mouseleave', noteMousePosition)
    }
  }, [cancelPending])

  useEffect(() => {
    function onFocusOut(event: FocusEvent): void {
      const stack = cardsRef.current
      const released = stack.find(
        (card) =>
          card.isReleased &&
          card.openedBy === 'focus' &&
          isInsideCardStack(stack, card.depth, event.target),
      )
      if (released) closeReleasedCardIfOutside(released.id, released.depth, event.relatedTarget)
      const dismissedAnchor = dismissedFocusAnchor.current
      if (
        dismissedAnchor?.contains(event.target as Node) &&
        !dismissedAnchor.contains(event.relatedTarget as Node | null)
      )
        dismissedFocusAnchor.current = null
    }
    document.addEventListener('focusout', onFocusOut)
    return () => document.removeEventListener('focusout', onFocusOut)
  }, [closeReleasedCardIfOutside])

  useLayoutEffect(() => {
    if (!cards.some((card) => card.kind === 'hint')) return
    function removeDetachedHints(): void {
      if (cards.some(isDetachedHint))
        setCards((current) => current.filter((card) => !isDetachedHint(card)))
    }
    removeDetachedHints()
    const observer = new MutationObserver(removeDetachedHints)
    observer.observe(document, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [cards])

  useEffect(() => {
    if (hasParentProvider) return
    function openHint(anchor: HTMLElement, trigger: 'mouseEnter' | 'focus'): void {
      const hint = anchor.dataset.tip
      if (!hint) return
      const parentCard = anchor.closest<HTMLElement>('[data-hover-card]')
      const depth = parentCard ? Number(parentCard.dataset.depth) + 1 : 0
      open(
        {
          kind: 'hint',
          anchorId: null,
          anchorElement: anchor,
          depth,
          anchorRect: measureBox().rect(anchor.getBoundingClientRect()),
          pointerOffsetX: null,
          isRow: false,
          wasOpenedWithKeyboard: trigger === 'focus',
          openedBy:
            trigger === 'focus' || anchor.contains(document.activeElement) ? 'focus' : 'pointer',
          render: () => hint,
        },
        HINT_OPEN_DELAY_MS,
        trigger,
      )
    }
    function closeHint(anchor: HTMLElement): void {
      if (pendingAnchorElement.current === anchor) cancelPending()
      setCards((current) => {
        const index = current.findIndex(
          (card) => card.kind === 'hint' && card.anchorElement === anchor,
        )
        return index < 0
          ? current
          : current.filter((card, cardIndex) => cardIndex < index || card.isPinned)
      })
    }
    function onMouseOver(event: globalThis.MouseEvent): void {
      const anchor = (event.target as Element).closest<HTMLElement>('[data-tip]')
      if (
        !anchor ||
        anchor.closest('[data-card-list]') ||
        anchor.contains(event.relatedTarget as Node | null)
      )
        return
      openHint(anchor, 'mouseEnter')
    }
    function onMouseOut(event: globalThis.MouseEvent): void {
      const anchor = (event.target as Element).closest<HTMLElement>('[data-tip]')
      if (
        !anchor ||
        anchor.closest('[data-card-list]') ||
        anchor.contains(event.relatedTarget as Node | null)
      )
        return
      if (dismissedFocusAnchor.current === anchor || !anchor.contains(document.activeElement))
        closeHint(anchor)
    }
    function onFocusIn(event: FocusEvent): void {
      const anchor = (event.target as Element).closest<HTMLElement>('[data-tip]')
      if (
        anchor &&
        !anchor.contains(event.relatedTarget as Node | null) &&
        isNavigationFocus(event.target)
      )
        openHint(anchor, 'focus')
    }
    function onFocusOut(event: FocusEvent): void {
      const anchor = (event.target as Element).closest<HTMLElement>('[data-tip]')
      if (anchor && !anchor.contains(event.relatedTarget as Node | null)) closeHint(anchor)
    }
    document.addEventListener('mouseover', onMouseOver)
    document.addEventListener('mouseout', onMouseOut)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    return () => {
      document.removeEventListener('mouseover', onMouseOver)
      document.removeEventListener('mouseout', onMouseOut)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
    }
  }, [open, cancelPending, isNavigationFocus, hasParentProvider, measureBox])

  const topPinnedCardId = cards.reduce<number | null>(
    (topId, card) => (card.isPinned ? card.id : topId),
    null,
  )
  return (
    <ControllerContext.Provider
      value={{
        measureBox,
        open,
        toggle,
        closeFrom,
        closeFocusOpenedFrom,
        removeAnchor,
        clear,
        controlCard,
        isMouseMove: (event) => mouseMoves.current.has(event),
        dismiss,
        isInsideCardFrom,
        isNavigationFocus,
        isPinKeyTap,
        pinnedAnchorIds: anchorIdsOf(cards.filter((card) => card.isPinned)),
        openAnchorIds: anchorIdsOf(cards),
      }}
    >
      {createPortal(probe, document.body)}
      {children}
      {cards.map((card) =>
        createPortal(
          <CardLayer
            closeIfOutside={closeReleasedCardIfOutside}
            key={card.id}
            card={card}
            isTopPinnedCard={card.id === topPinnedCardId}
          />,
          document.body,
        ),
      )}
    </ControllerContext.Provider>
  )
}

function nameUnderPointer(target: EventTarget | null): Element | null {
  return target instanceof Element ? target.closest('[data-toggles-card]') : null
}

function hasEnteredOnName({ nativeEvent, currentTarget }: React.MouseEvent<HTMLElement>): boolean {
  const enteredElement =
    nativeEvent.type === 'mouseout' ? nativeEvent.relatedTarget : nativeEvent.target
  const name = nameUnderPointer(enteredElement)
  return name !== null && currentTarget.contains(name)
}

interface PinnedMark {
  'data-hover-card-pinned': '' | undefined
}

interface CardFocusHandlers {
  onFocus: (event: React.FocusEvent<HTMLElement>) => void
  onBlur: (event: React.FocusEvent<HTMLElement>) => void
  onKeyUp: (event: React.KeyboardEvent<HTMLElement>) => void
}

export interface ListPlaceProps {
  ref: (element: HTMLElement | null) => void
}

export interface HoverCardAnchor {
  isOpen: boolean
  actingProps: PinnedMark &
    CardFocusHandlers & {
      onMouseEnter: (event: React.MouseEvent<HTMLElement>) => void
      onMouseLeave: () => void
    }
  nameProps: {
    'data-toggles-card': ''
    onMouseOver: (event: React.MouseEvent<HTMLElement>) => void
    onMouseOut: (event: React.MouseEvent<HTMLElement>) => void
    onClick: (event: React.MouseEvent<HTMLElement>) => void
  }
  keyboardProps: PinnedMark &
    CardFocusHandlers & {
      onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => void
    }
}

export function useHoverCard(hoverCard: HoverCard, anchoring?: HoverCardAnchoring): HoverCardAnchor
export function useHoverCard(
  hoverCard: HoverCard | null,
  anchoring?: HoverCardAnchoring,
): HoverCardAnchor | null
export function useHoverCard(
  hoverCard: HoverCard | null,
  {
    placement,
    isRow = false,
    getBesideElement,
    getFocusElement = (name) => name,
  }: HoverCardAnchoring = {},
): HoverCardAnchor | null {
  const controller = useContext(ControllerContext)
  const measureBox = controller?.measureBox ?? documentBox
  const depth = useContext(DepthContext)
  const anchorId = useId()
  const anchorElement = useRef<HTMLElement | null>(null)
  const removeAnchor = controller?.removeAnchor
  useEffect(
    () => () => {
      if (anchorElement.current && !anchorElement.current.isConnected) removeAnchor?.(anchorId)
    },
    [removeAnchor, anchorId],
  )

  if (!hoverCard) return null
  const { kind, delayMs, render, prefetch, isReady } = hoverCard
  const card = { kind, anchorId, depth, placement, render, prefetch, isReady }

  function cardAtPointer(event: React.MouseEvent<HTMLElement>): RequestedCard {
    const anchor = event.currentTarget
    const clientRect = anchor.getBoundingClientRect()
    return {
      ...card,
      anchorElement: anchor,
      anchorRect: measureBox().rect(clientRect),
      pointerOffsetX: event.clientX - clientRect.left,
      isRow,
      getBesideElement,
      wasOpenedWithKeyboard: false,
      openedBy: anchor.contains(document.activeElement) ? 'focus' : 'pointer',
    }
  }

  function cardAtName(name: HTMLElement): RequestedCard {
    const focusElement = getFocusElement(name) ?? name
    anchorElement.current = focusElement
    return {
      ...card,
      anchorElement: focusElement,
      placementElement: name,
      anchorRect: measureBox().rect(name.getBoundingClientRect()),
      pointerOffsetX: null,
      isRow: false,
      wasOpenedWithKeyboard: false,
      openedBy: focusElement.contains(document.activeElement) ? 'focus' : 'pointer',
    }
  }

  function cardAtFocus(event: React.SyntheticEvent<HTMLElement>): RequestedCard {
    const anchor = event.currentTarget
    anchorElement.current = anchor
    const box = measureBox()
    const anchorRect = box.rect(anchor.getBoundingClientRect())
    return {
      ...card,
      anchorElement: anchor,
      anchorRect,
      besideRect: isRow ? besideRowRect(box, anchorRect, anchor, getBesideElement) : undefined,
      pointerOffsetX: null,
      isRow,
      getBesideElement,
      wasOpenedWithKeyboard: true,
      openedBy: 'focus',
    }
  }

  const pinnedMark: PinnedMark = {
    'data-hover-card-pinned': controller?.pinnedAnchorIds.has(anchorId) ? '' : undefined,
  }
  const focusHandlers: CardFocusHandlers = {
    onFocus: (event) => {
      if (event.target !== event.currentTarget) return
      anchorElement.current = event.currentTarget
      if (controller?.isNavigationFocus(event.target))
        controller.open(cardAtFocus(event), delayMs, 'focus')
    },
    onBlur: (event) => controller?.closeFocusOpenedFrom(anchorId, depth, event.relatedTarget),
    onKeyUp: (event) => {
      if (event.target !== event.currentTarget || kind === 'hint') return
      if (!controller?.isPinKeyTap(event.nativeEvent)) return
      event.preventDefault()
      event.stopPropagation()
      controller.open(cardAtFocus(event), 0, 'pin')
    },
  }
  return {
    isOpen: controller?.openAnchorIds.has(anchorId) ?? false,
    actingProps: {
      ...pinnedMark,
      ...focusHandlers,
      onMouseEnter: (event) => {
        if (hasEnteredOnName(event)) return
        anchorElement.current = event.currentTarget
        controller?.open(cardAtPointer(event), delayMs, 'mouseEnter')
      },
      onMouseLeave: () => controller?.closeFrom(depth),
    },
    nameProps: {
      'data-toggles-card': '',
      onMouseOver: ({ target, relatedTarget, currentTarget }) => {
        if (
          nameUnderPointer(target) === currentTarget &&
          nameUnderPointer(relatedTarget) !== currentTarget
        )
          controller?.open(cardAtName(currentTarget), delayMs, 'mouseEnter')
      },
      onMouseOut: ({ target, relatedTarget, currentTarget }) => {
        if (
          nameUnderPointer(target) === currentTarget &&
          nameUnderPointer(relatedTarget) !== currentTarget
        )
          controller?.closeFrom(depth)
      },
      onClick: (event) => {
        event.stopPropagation()
        controller?.toggle(cardAtName(event.currentTarget), event)
      },
    },
    keyboardProps: {
      ...pinnedMark,
      ...focusHandlers,
      onKeyDown: (event) => {
        if (event.target !== event.currentTarget || event.nativeEvent.isComposing) return
        if (event.altKey || event.ctrlKey || event.metaKey) return
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        if (!event.repeat) controller?.toggle(cardAtFocus(event), { detail: 0 })
      },
    },
  }
}

export function useCardContainment(): CardController['isInsideCardFrom'] | undefined {
  return useContext(ControllerContext)?.isInsideCardFrom
}

interface ListCard {
  anchor: HTMLElement
  target?: HTMLElement
  card: HoverCard
  placement?: HoverCardAnchoring['placement']
  placementAnchor?: HTMLElement
}
export type ListPlace = () => ListCard | null

function pointedPlace(
  list: HTMLElement,
  target: Element,
  places: WeakMap<Element, ListPlace>,
): ListPlace | null {
  for (
    let element: Element | null = target;
    element && element !== list;
    element = element.parentElement
  ) {
    const place = places.get(element)
    if (place) return place
    if (element instanceof HTMLElement && element.dataset.tip) {
      const anchor = element
      return () => ({
        anchor,
        card: createHoverCard({
          kind: 'hint',
          delayMs: HINT_OPEN_DELAY_MS,
          render: () => anchor.dataset.tip,
        }),
      })
    }
  }
  return null
}

export function useHoverCardControl({
  isRow = false,
  getBesideElement,
}: Pick<HoverCardAnchoring, 'isRow' | 'getBesideElement'> = {}): {
  isNavigationFocus: CardController['isNavigationFocus']
  listProps: { ref: RefObject<HTMLDivElement | null>; 'data-card-list': '' }
  placeProps: (place: ListPlace) => ListPlaceProps
  goTo: (place: ListPlace | null) => void
  canFitBeside: (menu: HTMLElement) => boolean
  show: (
    anchor: HTMLElement,
    card: HoverCard,
    options: {
      placement?: HoverCardAnchoring['placement']
      target?: HTMLElement
      placementAnchor?: HTMLElement
      openedBy: CardEntry['openedBy']
    },
  ) => void
  hide: () => void
  dismiss: () => boolean
} {
  const controller = useContext(ControllerContext)
  const measureBox = controller?.measureBox ?? documentBox
  const depth = useContext(DepthContext)
  const anchorId = useId()
  const list = useRef<HTMLDivElement>(null)
  const places = useRef(new WeakMap<Element, ListPlace>())
  const owner = useRef<'mouse' | 'keys' | null>(null)
  const controlCard = controller?.controlCard
  const removeAnchor = controller?.removeAnchor
  function clearDetached(): void {
    const card = controlCard?.(anchorId)
    if (controller?.pinnedAnchorIds.has(anchorId) || card?.isPinned) owner.current = null
    else if (card && !card.controlTarget?.isConnected) removeAnchor?.(anchorId)
  }
  useLayoutEffect(clearDetached)
  useEffect(
    () => () => {
      const target = controlCard?.(anchorId)?.controlTarget
      if (target && !target.isConnected) removeAnchor?.(anchorId)
    },
    [anchorId, controlCard, removeAnchor],
  )
  const show: ReturnType<typeof useHoverCardControl>['show'] = (
    anchor,
    { kind, delayMs, render, prefetch, isReady },
    options,
  ) => {
    const box = measureBox()
    const anchorRect = box.rect((options.placementAnchor ?? anchor).getBoundingClientRect())
    controller?.open(
      {
        kind,
        anchorId,
        anchorElement: anchor,
        controlTarget: options.target ?? anchor,
        placementElement: options.placementAnchor,
        depth,
        anchorRect,
        besideRect:
          isRow && options.openedBy === 'focus'
            ? besideRowRect(box, anchorRect, anchor, getBesideElement)
            : undefined,
        getBesideElement,
        pointerOffsetX: null,
        isRow,
        wasOpenedWithKeyboard: options.openedBy === 'focus',
        openedBy: options.openedBy,
        placement: options.placement,
        render,
        prefetch,
        isReady,
      },
      delayMs,
      list.current ? 'list' : options.openedBy === 'pointer' ? 'mouseEnter' : 'focus',
    )
  }
  function visit(place: ListPlace | null, input: 'mouse' | 'keys'): void {
    const current = controlCard?.(anchorId)
    if (current?.isPinned) return
    owner.current = input
    const next = place?.()
    if (current) {
      if (
        next &&
        current.controlTarget === (next.target ?? next.anchor) &&
        current.kind === next.card.kind
      )
        return
      removeAnchor?.(anchorId)
    }
    if (next)
      show(next.anchor, next.card, { ...next, openedBy: input === 'mouse' ? 'pointer' : 'focus' })
  }
  useEffect(() => {
    const root = list.current
    if (!root) return
    function point(event: PointerEvent | WheelEvent): void {
      const target = event.target
      if (!root || !(target instanceof Element)) return
      const current = controlCard?.(anchorId)
      if (current?.isPinned) return
      const isMouseInControl = owner.current === 'mouse'
      if (event.type === 'wheel') {
        if (!root.contains(target)) return
      } else if ('pointerType' in event) {
        if (event.pointerType !== 'mouse') return
        if (!isMouseInControl && !controller?.isMouseMove(event)) return
      }
      if (root.contains(target)) {
        visit(pointedPlace(root, target, places.current), 'mouse')
      } else if (
        (isMouseInControl || current?.isReleased) &&
        !controller?.isInsideCardFrom(root, target)
      ) {
        if (current) removeAnchor?.(anchorId)
        owner.current = null
      }
    }
    document.addEventListener('pointermove', point, true)
    document.addEventListener('pointerover', point, true)
    document.addEventListener('wheel', point, { capture: true, passive: true })
    return () => {
      document.removeEventListener('pointermove', point, true)
      document.removeEventListener('pointerover', point, true)
      document.removeEventListener('wheel', point, true)
    }
  })
  return {
    listProps: { ref: list, 'data-card-list': '' },
    placeProps: (place) => ({
      ref: (element) => {
        if (element) places.current.set(element, place)
      },
    }),
    goTo: (place) => visit(place, 'keys'),
    isNavigationFocus: (target) => controller?.isNavigationFocus(target) ?? false,
    canFitBeside: (menu) => {
      const box = measureBox()
      return (
        positionedCardBeside(box.rect(menu.getBoundingClientRect()), 0, box.width, box.height) !==
        null
      )
    },
    show,
    hide: () => controller?.closeFrom(depth),
    dismiss: () => {
      const wasKeyboard = owner.current === 'keys'
      owner.current = null
      const current = controlCard?.(anchorId)
      if (!current || !list.current) return controller?.dismiss(anchorId) ?? false
      const wasOpen = controller?.dismiss(anchorId)
      if (!wasOpen) removeAnchor?.(anchorId)
      return wasKeyboard || Boolean(wasOpen && current.kind !== 'hint')
    },
  }
}

export function useClearHoverCards(): () => void {
  const controller = useContext(ControllerContext)
  return controller?.clear ?? (() => {})
}

export function HintAnchor({ text, children }: { text: string; children: ReactNode }): JSX.Element {
  return <span data-tip={text}>{children}</span>
}
