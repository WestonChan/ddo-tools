import type { ReactNode } from 'react'
import { costLineLabel, type CostLine } from '../lib/costLine'
import './CostLineList.css'

export function CostLineList({
  costs,
  name,
}: {
  costs: readonly CostLine[]
  name?: (cost: CostLine) => ReactNode
}): ReactNode {
  return costs.map((cost, index) => (
    <span
      key={`${cost.kind}-${cost.slug}-${index}`}
      className={name ? 'cost-line cost-line--named' : 'cost-line'}
    >
      {name ? (
        <>
          <span className="cost-line__quantity">{cost.quantity} × </span>
          <span className="cost-line__name">{name(cost)}</span>
        </>
      ) : (
        costLineLabel(cost)
      )}
    </span>
  ))
}
