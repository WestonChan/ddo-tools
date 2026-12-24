import type { JSX, ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { SeparatedFacts } from '../../../components'
import type { GalleryFact, GalleryFactsPlacement, GalleryFactsRow } from './galleryFacts'

const PLACEMENT_CLASS_SUFFIXES: Record<GalleryFactsPlacement, string> = {
  left: 'left',
  center: 'center',
  right: 'right',
  'centered flex row': 'flex-row',
  'right-aligned inline flex': 'inline-flex',
  'flex column': 'flex-column',
}

function drawnFact(fact: GalleryFact): ReactNode {
  if (typeof fact === 'string') return fact
  if (fact.kind === 'number') return <span className="num">{fact.label}</span>
  return (
    <a className="component-gallery__fact-link" href="#facts">
      {fact.label}
      <ArrowUpRight size={12} aria-hidden />
    </a>
  )
}

export function GalleryFactsSpecimen({ specimen }: { specimen: GalleryFactsRow }): JSX.Element {
  const { facts, placement = 'left', frameWidthsPx, isOneLine } = specimen
  return (
    <div className="component-gallery__facts">
      {(frameWidthsPx ?? [undefined]).map((widthPx) => (
        <div
          key={widthPx ?? 'full'}
          className="component-gallery__facts-frame"
          style={{ width: widthPx }}
        >
          <div
            className={`component-gallery__facts-row component-gallery__facts-row--${PLACEMENT_CLASS_SUFFIXES[placement]}`}
          >
            <SeparatedFacts facts={facts.map(drawnFact)} isOneLine={isOneLine} />
          </div>
        </div>
      ))}
    </div>
  )
}
