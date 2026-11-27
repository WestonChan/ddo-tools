import type { ReactNode } from 'react'
import { costLineLabel, type CostLine } from '../lib/costLine'
import './CostLineList.css'

export function CostLineList({ costs }: { costs: readonly CostLine[] }): ReactNode {
  return costs.map((cost, index) => (
    <span key={`${cost.kind}-${cost.slug}-${index}`} className="cost-line">
      {costLineLabel(cost)}
    </span>
  ))
}
