import { SearchText } from '../SearchText'
import type { JSX } from 'react'
import './DetailCard.css'
export function DetailValueRow({ label, value }: { label: string; value: number }): JSX.Element {
  return (
    <div className="detail-value-row hover-card-row">
      <span data-card-piece="count-label" className="detail-value-row__label">
        <SearchText text={label} />
      </span>
      <span data-card-piece="count" className="detail-value-row__value num">
        <SearchText text={value.toLocaleString('en-US')} />
      </span>
    </div>
  )
}
