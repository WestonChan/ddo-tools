import type { JSX } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { CostLineList, useHoverCard, NESTED_CARD_OPEN_DELAY_MS } from '../../../../components'
import type { CostLine } from '../../../../lib/costLine'
import { prefetchItemCard, isItemCardReady } from '../../queries/useItems'
import type { OpenItem } from './useOpenItemFromCard'
import { COST_LINE_TARGETS, type CostLineTarget } from './costLineTargets'
import { ResourceHoverAnchor } from './ResourceHoverAnchor'
import { ItemHoverContent } from './ResourceHoverCards'
import { ItemDefinitionHoverAnchor, type ItemDefinitionOwner } from './ItemDefinitionHoverAnchor'

type CostLineNameProps = {
  line: CostLine
  owner: ItemDefinitionOwner | null
  onOpenItem?: OpenItem
}

function costLineTarget(line: CostLine, owner: ItemDefinitionOwner | null): CostLineTarget | null {
  const target = Object.hasOwn(COST_LINE_TARGETS, line.kind) ? COST_LINE_TARGETS[line.kind] : null
  return target === 'item' || owner !== null ? target : null
}

export function ResourceCostLineList({
  costs,
  owner,
  onOpenItem,
}: {
  costs: readonly CostLine[]
  owner: ItemDefinitionOwner | null
  onOpenItem?: OpenItem
}): JSX.Element {
  return (
    <CostLineList
      lines={costs.map((line, index) => ({
        key: index,
        quantity: line.quantity,
        name: <ResourceCostLineName line={line} owner={owner} onOpenItem={onOpenItem} />,
      }))}
    />
  )
}

export function ResourceCostLineName({ line, owner, onOpenItem }: CostLineNameProps): JSX.Element {
  const target = costLineTarget(line, owner)
  if (target === 'item') return <ItemCostLineHoverAnchor line={line} onOpenItem={onOpenItem} />
  if (!target || owner === null) return <>{line.name}</>
  return (
    <ItemDefinitionHoverAnchor
      target={target}
      name={line.name}
      slug={line.slug}
      owner={owner}
      onOpenItem={onOpenItem}
      hasInlineText
    />
  )
}

function ItemCostLineHoverAnchor({
  line,
  onOpenItem,
}: Pick<CostLineNameProps, 'line' | 'onOpenItem'>): JSX.Element {
  const queryClient = useQueryClient()
  const anchor = useHoverCard({
    kind: 'item',
    delayMs: NESTED_CARD_OPEN_DELAY_MS,
    prefetch: () => prefetchItemCard(queryClient, line.slug),
    isReady: () => isItemCardReady(queryClient, line.slug),
    render: () => <ItemHoverContent itemSlug={line.slug} onOpenItem={onOpenItem} />,
  })
  return (
    <ResourceHoverAnchor anchor={anchor} hasInlineText>
      {line.name}
    </ResourceHoverAnchor>
  )
}
