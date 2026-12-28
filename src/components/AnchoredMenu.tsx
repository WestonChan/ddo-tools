import {
  useEffect,
  useLayoutEffect,
  useRef,
  type JSX,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { SearchWords } from './cardSearch'
import { useFixedBox, subscribeToVisualViewport, type FixedBox, type FixedRect } from './fixedBox'
import './AnchoredMenu.css'

export type AnchoredMenuPlacement = 'below' | 'above'
export type AnchoredMenuCloseReason = 'escape' | 'outside' | 'focus-leaving'

interface AnchoredMenuProps {
  id: string
  anchorRef: RefObject<HTMLElement | null>
  placement: AnchoredMenuPlacement
  widthPx: number | 'anchor'
  endAlignedWithinRef?: RefObject<HTMLElement | null>
  label: string
  className?: string
  onClose: (reason: AnchoredMenuCloseReason) => void
  onEscape?: () => boolean
  children: ReactNode
}

const ANCHOR_GAP_PX = 4
const MINIMUM_MENU_HEIGHT_PX = 160
const FOCUSABLE_ROW_SELECTOR =
  'input:not(:disabled), button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'

function openingPlacement(
  requestedPlacement: AnchoredMenuPlacement,
  box: FixedBox,
  uncoveredRect: FixedRect,
): AnchoredMenuPlacement {
  const roomBelowPx = box.height - uncoveredRect.bottom - ANCHOR_GAP_PX
  const roomAbovePx = uncoveredRect.top - ANCHOR_GAP_PX
  const [requestedRoomPx, otherRoomPx] =
    requestedPlacement === 'below' ? [roomBelowPx, roomAbovePx] : [roomAbovePx, roomBelowPx]
  if (requestedRoomPx >= MINIMUM_MENU_HEIGHT_PX || requestedRoomPx >= otherRoomPx)
    return requestedPlacement
  return requestedPlacement === 'below' ? 'above' : 'below'
}

function placeMenuAgainstAnchor(
  menu: HTMLElement,
  box: FixedBox,
  anchorRect: FixedRect,
  placement: AnchoredMenuPlacement,
  widthPx: number | 'anchor',
  endAlignedWithin: FixedRect | undefined,
): void {
  const uncoveredRect = endAlignedWithin ?? anchorRect
  const requestedWidth = widthPx === 'anchor' ? anchorRect.width : widthPx
  const menuWidth = Math.max(
    0,
    Math.min(
      requestedWidth,
      endAlignedWithin?.width ?? requestedWidth,
      box.width - ANCHOR_GAP_PX * 2,
    ),
  )
  menu.style.width = `${menuWidth}px`
  const rightmostLeftPx = box.width - menuWidth - ANCHOR_GAP_PX
  const alignedLeftPx = endAlignedWithin ? anchorRect.right - menuWidth : anchorRect.left
  menu.style.left = `${Math.max(ANCHOR_GAP_PX, Math.min(alignedLeftPx, rightmostLeftPx))}px`
  const isBelow = placement === 'below'
  const insetPx = (isBelow ? uncoveredRect.bottom : box.height - uncoveredRect.top) + ANCHOR_GAP_PX
  const availableHeightPx = box.height - insetPx - ANCHOR_GAP_PX
  menu.style.maxHeight = `${Math.max(MINIMUM_MENU_HEIGHT_PX, availableHeightPx)}px`
  menu.style.top = isBelow ? `${insetPx}px` : ''
  menu.style.bottom = isBelow ? '' : `${insetPx}px`
}

const MOUSE_FOCUSABLE_SELECTOR =
  'input, select, textarea, button, a[href], [tabindex], [contenteditable=""], [contenteditable="true"]'

function keepFocusWhenPressingWhatTakesNoFocus(event: ReactMouseEvent<HTMLElement>): void {
  const focusTarget =
    event.target instanceof Element ? event.target.closest(MOUSE_FOCUSABLE_SELECTOR) : null
  if (!focusTarget || !event.currentTarget.contains(focusTarget)) event.preventDefault()
}

function rowToFocusIn(menu: HTMLElement): HTMLElement | null {
  return (
    menu.querySelector<HTMLElement>('[aria-current]') ??
    menu.querySelector<HTMLElement>(FOCUSABLE_ROW_SELECTOR)
  )
}

export function AnchoredMenu({
  id,
  anchorRef,
  placement,
  widthPx,
  endAlignedWithinRef,
  label,
  className,
  onClose,
  onEscape,
  children,
}: AnchoredMenuProps): JSX.Element {
  const { probe, measure } = useFixedBox()
  const menuRef = useRef<HTMLDivElement | null>(null)
  const chosenPlacement = useRef<AnchoredMenuPlacement | null>(null)
  const hadNothingToFocusRef = useRef(false)
  const wasClosedFromOutsideRef = useRef(false)

  useLayoutEffect(() => {
    function followAnchor(): void {
      const menu = menuRef.current
      const anchor = anchorRef.current
      if (!menu || !anchor) return
      const box = measure()
      const anchorRect = box.rect(anchor.getBoundingClientRect())
      const line = endAlignedWithinRef?.current
      const endAlignedWithin = line ? box.rect(line.getBoundingClientRect()) : undefined
      chosenPlacement.current ??= openingPlacement(placement, box, endAlignedWithin ?? anchorRect)
      placeMenuAgainstAnchor(
        menu,
        box,
        anchorRect,
        chosenPlacement.current,
        widthPx,
        endAlignedWithin,
      )
    }
    followAnchor()
    const unsubscribe = subscribeToVisualViewport(followAnchor)
    window.addEventListener('resize', followAnchor)
    window.addEventListener('scroll', followAnchor, true)
    return () => {
      unsubscribe()
      window.removeEventListener('resize', followAnchor)
      window.removeEventListener('scroll', followAnchor, true)
    }
  }, [anchorRef, endAlignedWithinRef, measure, placement, widthPx])

  useLayoutEffect(() => {
    const menu = menuRef.current
    const anchor = anchorRef.current
    if (menu) rowToFocusIn(menu)?.focus()
    return () => {
      if (menu?.contains(document.activeElement) && anchor?.isConnected)
        anchor.focus({ preventScroll: wasClosedFromOutsideRef.current })
    }
  }, [anchorRef])

  useLayoutEffect(() => {
    const menu = menuRef.current
    const row = menu && rowToFocusIn(menu)
    if (!row) {
      hadNothingToFocusRef.current = true
      return
    }
    if (!hadNothingToFocusRef.current) return
    hadNothingToFocusRef.current = false
    const focused = document.activeElement
    if (!focused || focused === document.body || focused === anchorRef.current) row.focus()
  })

  useEffect(() => {
    const menu = menuRef.current
    const anchor = anchorRef.current
    function isInsideMenuOrAnchor(node: Node): boolean {
      return !!menu?.contains(node) || !!anchor?.contains(node)
    }
    function closeFromOutside(): void {
      wasClosedFromOutsideRef.current = true
      onClose('outside')
    }
    function closeOnOutsideMousedown(e: MouseEvent): void {
      if (e.target instanceof Node && !isInsideMenuOrAnchor(e.target)) closeFromOutside()
    }
    function closeOnEscape(e: KeyboardEvent): void {
      if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented) return
      if (onEscape?.()) {
        e.preventDefault()
        e.stopImmediatePropagation()
        return
      }
      e.stopPropagation()
      onClose('escape')
    }
    function closeOnFocusLeaving(e: FocusEvent): void {
      if (e.relatedTarget instanceof Node && !isInsideMenuOrAnchor(e.relatedTarget))
        onClose('focus-leaving')
    }
    const anchorVisibility = new IntersectionObserver(
      (entries) => {
        if (entries.at(-1)?.intersectionRatio === 0) closeFromOutside()
      },
      { threshold: Number.EPSILON },
    )
    if (anchor) anchorVisibility.observe(anchor)
    document.addEventListener('mousedown', closeOnOutsideMousedown)
    document.addEventListener('keydown', closeOnEscape, true)
    menu?.addEventListener('focusout', closeOnFocusLeaving)
    anchor?.addEventListener('focusout', closeOnFocusLeaving)
    return () => {
      anchorVisibility.disconnect()
      document.removeEventListener('mousedown', closeOnOutsideMousedown)
      document.removeEventListener('keydown', closeOnEscape, true)
      menu?.removeEventListener('focusout', closeOnFocusLeaving)
      anchor?.removeEventListener('focusout', closeOnFocusLeaving)
    }
  }, [anchorRef, onClose, onEscape])

  return (
    <>
      <div
        ref={menuRef}
        id={id}
        role="group"
        aria-label={label}
        className={`anchored-menu${className ? ` ${className}` : ''}`}
        onMouseDown={keepFocusWhenPressingWhatTakesNoFocus}
      >
        <SearchWords value={[]}>{children}</SearchWords>
      </div>
      {probe}
    </>
  )
}
