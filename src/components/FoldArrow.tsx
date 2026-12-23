import { ChevronDown } from 'lucide-react'
import type { JSX } from 'react'
import './FoldArrow.css'

const CHEVRON_GLYPH_VIEW_BOX = '5 5 14 14'
const CHEVRON_GLYPH_PX = 8

export function FoldArrow({ isExpanded }: { isExpanded: boolean }): JSX.Element {
  return (
    <ChevronDown
      size={CHEVRON_GLYPH_PX}
      viewBox={CHEVRON_GLYPH_VIEW_BOX}
      aria-hidden
      className={`fold-arrow${isExpanded ? ' fold-arrow--expanded' : ''}`}
    />
  )
}
