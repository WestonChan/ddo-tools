import type { JSX } from 'react'
import { CostLineList, SeparatedFacts } from '../../../../components'
import { CardLevel } from './CardLevel'
import type { CostLine } from '../../../../lib/costLine'
import type { OpenItem } from './useOpenItemFromCard'
import type { CardReference, ItemDefinitionOwner } from './cardReferences'
import { ReferenceName } from './ReferenceName'
import { resourceCostLines } from './resourceCostLines'
import { sentenceCased } from './sentenceCased'
import { CardNumber } from './CardNumber'

export function CardListRow({
  name,
  card,
  owner = null,
  onOpenItem,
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
  name: string
  card: CardReference
  onOpenItem?: OpenItem
  owner?: ItemDefinitionOwner | null
  slot?: string
  minimumLevel?: number | null
  level?: number | null
  chest?: string | null
  isRareLoot?: boolean
  tier?: string | null
  pack?: string | null
  count?: number
  price?: readonly CostLine[]
}): JSX.Element {
  const item = card.kind === 'item' ? card : null
  const open = item?.onOpenItem ?? onOpenItem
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
        <CardNumber value={count} noun="item" />
      </span>
    ),
  ]
  return (
    <div className="resources-hover-row resources-source-item-row hover-card-row">
      <span data-card-piece="list-name">
        <ReferenceName
          card={card}
          hasInlineText
          onOpen={item && open ? () => open(item.slug, name) : undefined}
        >
          {name}
        </ReferenceName>
      </span>
      {facts.some(Boolean) && (
        <span data-card-piece="list-facts" className="resources-source-item-details">
          <SeparatedFacts facts={facts} />
        </span>
      )}
      {price.length > 0 && <CostLineList lines={resourceCostLines(price, owner, open)} />}
    </div>
  )
}
