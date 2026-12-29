import { SearchText } from '../SearchText'
import type { JSX, ReactNode } from 'react'
import './DetailCard.css'

export function DetailValueRow({
  label,
  value,
  valueMarker,
  type,
  tone = 'accent',
  isNumeric = true,
  className,
}: {
  label: ReactNode
  value: string | number
  valueMarker?: ReactNode
  type?: string | null
  tone?: 'accent' | 'damage'
  isNumeric?: boolean
  className?: string
}): JSX.Element {
  return (
    <div className={`detail-value-row${className ? ` ${className}` : ''}`} data-tone={tone}>
      <span className="detail-value-row__label">
        <SearchText text={label} />
      </span>
      {type && (
        <span className="detail-value-row__type">
          <SearchText text={type} />
        </span>
      )}
      <span className={`detail-value-row__value${isNumeric ? ' num' : ''}`}>
        <SearchText text={value} />
        {valueMarker}
      </span>
    </div>
  )
}
