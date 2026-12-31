import type { JSX } from 'react'
import { SearchText } from '../../../../components'

export function CardLevel(
  props: { minimumLevel: number } | { level: number | null; epicLevel?: number | null },
): JSX.Element | null {
  const isMinimum = 'minimumLevel' in props
  const word = isMinimum ? 'ML ' : 'Level '
  const numbers = isMinimum
    ? [props.minimumLevel]
    : [props.level, props.epicLevel].filter((level) => level != null)
  if (!numbers.length) return null
  const text = word + numbers.join(' / ')
  return (
    <span data-card-piece="level" className="resources-card-level">
      <SearchText text={text} end={word.length} />
      <span className="num">
        <SearchText text={text} start={word.length} />
      </span>
    </span>
  )
}
