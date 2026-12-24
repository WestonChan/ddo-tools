import type { JSX, ReactNode } from 'react'
import { ArrowUpRight, Gem } from 'lucide-react'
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
  switch (fact.kind) {
    case 'number':
      return <span className="num">{fact.label}</span>
    case 'link':
      return (
        <a className="component-gallery__fact-box component-gallery__fact-link" href="#facts">
          {fact.label}
          <ArrowUpRight size={12} aria-hidden />
        </a>
      )
    case 'box':
      return <FactBox label={fact.label} />
    case 'counted box': {
      const [count, name] = fact.label.split('×')
      return (
        <span>
          {count}×<FactBox label={name} />
        </span>
      )
    }
  }
}

function FactBox({ label }: { label: string }): JSX.Element {
  return (
    <span className="component-gallery__fact-box">
      {label}
      <Gem size={12} aria-hidden />
    </span>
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
