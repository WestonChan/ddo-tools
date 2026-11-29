import type { Key, ReactNode } from 'react'
import './CostLineList.css'

export function CostLineList({
  lines,
}: {
  lines: readonly { key: Key; quantity: number; name: ReactNode }[]
}): ReactNode {
  if (lines.length === 0) return null
  return (
    <span className="cost-line-list">
      {lines.map((line) => (
        <span key={line.key} className="cost-line">
          <span className="cost-line__quantity">
            <span className="cost-line__digits">{line.quantity}</span>
          </span>
          <span className="cost-line__separator"> × </span>
          <span className="cost-line__name">{line.name}</span>
        </span>
      ))}
    </span>
  )
}
