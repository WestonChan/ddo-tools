import { SearchText } from './SearchText'
import type { Key, ReactNode } from 'react'
import './CostLineList.css'

export interface CostLineListEntry {
  key: Key
  quantity: number
  name: ReactNode
}

export function CostLineList({
  lines,
  hasDetailLines = false,
}: {
  lines: readonly CostLineListEntry[]
  hasDetailLines?: boolean
}): ReactNode {
  if (lines.length === 0) return null
  return (
    <span className={`cost-line-list${hasDetailLines ? ' cost-line-list--detail-lines' : ''}`}>
      {lines.map((line) => (
        <span key={line.key} className="cost-line">
          <span data-card-piece="quantity" className="cost-line__quantity">
            <span className="cost-line__digits">
              <SearchText text={line.quantity} />
            </span>
          </span>
          <span data-card-piece="price-separator" className="cost-line__separator">
            {' '}
            ×{' '}
          </span>
          <span data-card-piece="ingredient-name" className="cost-line__name">
            <SearchText text={line.name} />
          </span>
        </span>
      ))}
    </span>
  )
}
