import type { JSX } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  SearchText,
  NESTED_CARD_OPEN_DELAY_MS,
  type HoverCardOptions,
} from '../../../../components'
import type { CostLine } from '../../../../lib/costLine'
import { prefetchItemCard, isItemCardReady } from '../../queries/useItems'
import type { OpenItem } from './useOpenItemFromCard'
import { COST_LINE_TARGETS, type CostLineTarget } from './costLineTargets'
import { ResourceHoverAnchor } from './ResourceHoverAnchor'
import { ItemHoverContent } from './ResourceHoverCards'
import { ItemDefinitionHoverAnchor, type ItemDefinitionOwner } from './ItemDefinitionHoverAnchor'

type CostLineNameProps = {
  words?: readonly string[]
  line: CostLine
  owner: ItemDefinitionOwner | null
  onOpenItem?: OpenItem
}

function costLineTarget(line: CostLine, owner: ItemDefinitionOwner | null): CostLineTarget | null {
  const target = Object.hasOwn(COST_LINE_TARGETS, line.kind) ? COST_LINE_TARGETS[line.kind] : null
  return target === 'item' || owner !== null ? target : null
}

export function ResourceCostLineName({
  line,
  owner,
  onOpenItem,
  words,
}: CostLineNameProps): JSX.Element {
  const target = costLineTarget(line, owner)
  if (target === 'item')
    return <ItemCostLineHoverAnchor words={words} line={line} onOpenItem={onOpenItem} />
  if (!target || owner === null)
    return (
      <>
        <SearchText text={line.name} words={words} />
      </>
    )
  return (
    <ItemDefinitionHoverAnchor
      target={target}
      words={words}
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
  words,
  onOpenItem,
}: Pick<CostLineNameProps, 'line' | 'onOpenItem' | 'words'>): JSX.Element {
  const queryClient = useQueryClient()
  const card: HoverCardOptions = {
    kind: 'item',
    delayMs: NESTED_CARD_OPEN_DELAY_MS,
    prefetch: () => prefetchItemCard(queryClient, line.slug),
    isReady: () => isItemCardReady(queryClient, line.slug),
    render: () => <ItemHoverContent itemSlug={line.slug} onOpenItem={onOpenItem} />,
  }
  return (
    <ResourceHoverAnchor card={card} hasInlineText>
      <SearchText text={line.name} words={words} />
    </ResourceHoverAnchor>
  )
}
