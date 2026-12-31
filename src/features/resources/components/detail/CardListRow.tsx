import type { JSX, ReactNode } from 'react'
import { SearchText, CostLineList, SeparatedFacts } from '../../../../components'
import { CardLevel } from './CardLevel'
import type { ResourceCostLine } from './resourceCostLines'
import { sentenceCased } from './sentenceCased'
import { countLabel } from './countLabel'

export function CardListRow({
  children,
  slot,
  minimumLevel,
  level,
  chest,
  isRareLoot,
  tier,
  pack,
  count,
  price = [],
}: {
  children: ReactNode
  slot?: string
  minimumLevel?: number | null
  level?: number | null
  chest?: string | null
  isRareLoot?: boolean
  tier?: string | null
  pack?: string | null
  count?: number
  price?: ResourceCostLine[]
}): JSX.Element {
  const facts = [
    slot?.trim(),
    minimumLevel != null && <CardLevel minimumLevel={minimumLevel} />,
    level != null && <CardLevel level={level} />,
    chest?.trim() && sentenceCased(chest),
    isRareLoot && 'Rare',
    tier?.trim() && sentenceCased(tier),
    pack?.trim(),
    count != null && (
      <span data-card-piece="row-count">
        <SearchText text={countLabel(count, 'item')} />
      </span>
    ),
  ]
  return (
    <div className="resources-hover-row resources-source-item-row hover-card-row">
      <span data-card-piece="list-name">{children}</span>
      {facts.some(Boolean) && (
        <span data-card-piece="list-facts" className="resources-source-item-details">
          <SeparatedFacts facts={facts} />
        </span>
      )}
      <CostLineList lines={price} />
    </div>
  )
}
