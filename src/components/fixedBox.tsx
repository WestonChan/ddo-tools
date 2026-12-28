import { useCallback, useRef, type JSX } from 'react'

export interface FixedRect extends DOMRectReadOnly {
  readonly __fixedRect: unique symbol
}

export class FixedBox {
  readonly width: number
  readonly height: number
  private readonly left: number
  private readonly top: number

  constructor(probe: HTMLElement | null) {
    const bounds = probe?.getClientRects()[0]
    this.width = bounds?.width ?? document.documentElement.clientWidth
    this.height = bounds?.height ?? document.documentElement.clientHeight
    this.left = bounds?.left ?? 0
    this.top = bounds?.top ?? 0
  }

  rect(clientRect: DOMRect): FixedRect {
    return new DOMRectReadOnly(
      clientRect.left - this.left,
      clientRect.top - this.top,
      clientRect.width,
      clientRect.height,
    ) as FixedRect
  }
}

export function useFixedBox(): { probe: JSX.Element; measure: () => FixedBox } {
  const ref = useRef<HTMLSpanElement>(null)
  const measure = useCallback(() => new FixedBox(ref.current), [])
  const probe = (
    <span
      ref={ref}
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, visibility: 'hidden', pointerEvents: 'none' }}
    />
  )
  return { probe, measure }
}

export function subscribeToVisualViewport(onChange: () => void): () => void {
  const viewport = window.visualViewport
  viewport?.addEventListener('resize', onChange)
  viewport?.addEventListener('scroll', onChange)
  return () => {
    viewport?.removeEventListener('resize', onChange)
    viewport?.removeEventListener('scroll', onChange)
  }
}
