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
  target: CostLineTarget | null
  hasLinkedName: boolean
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
  const targets = new Map(costs.map((line) => [line, costLineTarget(line, owner)]))
  const hasLinkedName = [...targets.values()].some((target) => target !== null)
  return (
    <CostLineList
      costs={costs}
      name={(line) => (
        <CostLineName
          line={line}
          target={targets.get(line) ?? null}
          hasLinkedName={hasLinkedName}
          owner={owner}
          onOpenItem={onOpenItem}
        />
      )}
    />
  )
}

function CostLineName({
  line,
  target,
  hasLinkedName,
  owner,
  onOpenItem,
}: CostLineNameProps): JSX.Element {
  if (target === 'item') return <ItemCostLineHoverAnchor line={line} onOpenItem={onOpenItem} />
  if (!target || owner === null)
    return hasLinkedName ? (
      <span className="resources-cost-line-name">{line.name}</span>
    ) : (
      <>{line.name}</>
    )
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
