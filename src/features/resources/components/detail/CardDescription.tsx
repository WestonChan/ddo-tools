import { useState, useLayoutEffect, useRef, type JSX } from 'react'
import { SearchText, Fold, useSearchWords } from '../../../../components'
import { searchRanges } from '../../../../lib/searchWords'

export function CardDescription({ entries }: { entries: readonly string[] }): JSX.Element {
  return (
    <>
      {entries.map((description, index) => (
        <p key={index} data-card-piece="description" className="resources-detail-description">
          <SearchText text={description} />
        </p>
      ))}
    </>
  )
}

const DESCRIPTION_OVERFLOW_TOLERANCE_PX = 1

export function BriefCardDescription({ entries }: { entries: readonly string[] }): JSX.Element {
  const [descriptionText] = entries
  const words = useSearchWords()
  const descriptionRef = useRef<HTMLParagraphElement | null>(null)
  const expansion = useState(false)
  const [isExpanded] = expansion
  const [hasOverflow, setHasOverflow] = useState(false)
  useLayoutEffect(() => {
    const description = descriptionRef.current
    if (!description) return
    let isActive = true
    const measureOverflow = (): void => {
      if (isActive && !isExpanded)
        setHasOverflow(
          description.scrollHeight - description.clientHeight > DESCRIPTION_OVERFLOW_TOLERANCE_PX,
        )
    }
    measureOverflow()
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measureOverflow)
    observer?.observe(description)
    const fonts = document.fonts
    fonts?.addEventListener('loadingdone', measureOverflow)
    fonts?.addEventListener('loadingerror', measureOverflow)
    void fonts?.ready?.then(measureOverflow)
    return () => {
      isActive = false
      observer?.disconnect()
      fonts?.removeEventListener('loadingdone', measureOverflow)
      fonts?.removeEventListener('loadingerror', measureOverflow)
    }
  }, [descriptionText, isExpanded])
  return (
    <Fold
      className="resources-brief-description"
      expansion={expansion}
      closedLabel={
        hasOverflow || isExpanded
          ? searchRanges(descriptionText, words).length
            ? `Show more, Matches your search`
            : 'Show more'
          : null
      }
      first={
        <p
          ref={descriptionRef}
          data-card-piece="description"
          className={`resources-detail-description resources-detail-description--brief${isExpanded ? ' resources-detail-description--expanded' : ''}`}
        >
          <SearchText text={descriptionText} />
        </p>
      }
      rest={null}
    />
  )
}
