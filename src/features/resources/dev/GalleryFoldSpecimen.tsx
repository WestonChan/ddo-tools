import { useState, type JSX } from 'react'
import { DETAIL_LINE_PROPERTIES, Fold } from '../../../components'
import type { GalleryFold } from './galleryFolds'
import { GalleryScrolledCard } from './GalleryScrolledCard'

function FoldRows({ rows }: { rows: readonly string[] }): JSX.Element {
  return (
    <ul className="component-gallery__fold-rows">
      {rows.map((row) => (
        <li key={row}>{row}</li>
      ))}
    </ul>
  )
}

function DrawnFold({
  fold: { heading, firstRows, restRows, closedLabel, besideControl, foldInside },
  isOpenAtFirst,
}: {
  fold: GalleryFold
  isOpenAtFirst: boolean
}): JSX.Element {
  const expansion = useState(isOpenAtFirst)
  return (
    <Fold
      closedLabel={closedLabel}
      besideControl={besideControl}
      expansion={expansion}
      first={
        <>
          <div className="section-label">{heading}</div>
          <FoldRows rows={firstRows} />
          {foldInside && <DrawnFold fold={foldInside} isOpenAtFirst={isOpenAtFirst} />}
        </>
      }
      rest={restRows.length > 0 && <FoldRows rows={restRows} />}
    />
  )
}

export function GalleryFoldSpecimen({
  fold,
  isScrolled = false,
}: {
  fold: GalleryFold
  isScrolled?: boolean
}): JSX.Element {
  return (
    <div className="component-gallery__pair" style={DETAIL_LINE_PROPERTIES}>
      <figure className="component-gallery__figure">
        <figcaption className="section-label">Closed at first</figcaption>
        <div className="component-gallery__fold-frame">
          <DrawnFold fold={fold} isOpenAtFirst={false} />
        </div>
      </figure>
      <figure className="component-gallery__figure">
        <figcaption className="section-label">
          {isScrolled ? 'Open at first, in a scrolled card' : 'Open at first'}
        </figcaption>
        {isScrolled ? (
          <GalleryScrolledCard lineSelector=".fold__control">
            <DrawnFold fold={fold} isOpenAtFirst />
          </GalleryScrolledCard>
        ) : (
          <div className="component-gallery__fold-frame">
            <DrawnFold fold={fold} isOpenAtFirst />
          </div>
        )}
      </figure>
    </div>
  )
}
