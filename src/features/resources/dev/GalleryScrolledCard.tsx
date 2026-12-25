import { useLayoutEffect, useRef, type JSX, type ReactNode } from 'react'
import { HoverCardPreview } from '../../../components'

const DISTANCE_PAST_LINE_PX = 100

export function GalleryScrolledCard({
  lineSelector,
  children,
}: {
  lineSelector: string
  children: ReactNode
}): JSX.Element {
  const frameRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const card = frameRef.current!.querySelector<HTMLElement>('.hover-card')!
    const line = card.querySelector<HTMLElement>(lineSelector)!
    if (line.getAttribute('aria-expanded') === 'false') line.click()
    const frameId = requestAnimationFrame(() => {
      card.scrollTop =
        line.getBoundingClientRect().top - card.getBoundingClientRect().top + DISTANCE_PAST_LINE_PX
    })
    return () => cancelAnimationFrame(frameId)
  }, [lineSelector])
  return (
    <div ref={frameRef} className="component-gallery__scrolled-card">
      <HoverCardPreview>{children}</HoverCardPreview>
    </div>
  )
}
