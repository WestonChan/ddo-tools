import type { JSX } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  SearchText,
  NESTED_CARD_OPEN_DELAY_MS,
  type HoverCardOptions,
} from '../../../../components'
import { apiDetailPath, type Slug } from '../../../../lib/api'
import { sourceDetailQueryOptions, isDetailQueryReady } from '../../queries/useItems'
import type { OpenItem } from './useOpenItemFromCard'
import type { CostLineTarget } from './costLineTargets'
import { ResourceHoverAnchor } from './ResourceHoverAnchor'
import { ItemListHoverCard, ItemRuleHoverCard } from './ItemAcceptanceCards'
import { itemDefinitionStatus } from './itemDefinitionStatus'

export type ItemDefinitionOwner = { kind: 'vendor' | 'craftingSystem'; slug: Slug }

type ItemDefinitionAnchorProps = {
  target: Exclude<CostLineTarget, 'item'>
  name: string
  slug: Slug
  owner: ItemDefinitionOwner
  onOpenItem?: OpenItem
}

export function ItemDefinitionHoverAnchor({
  hasInlineText,
  words,
  ...props
}: ItemDefinitionAnchorProps & { hasInlineText: boolean; words?: readonly string[] }): JSX.Element {
  const queryClient = useQueryClient()
  const card: HoverCardOptions = {
    kind: props.target,
    delayMs: NESTED_CARD_OPEN_DELAY_MS,
    prefetch: () =>
      queryClient.ensureQueryData(sourceDetailQueryOptions(props.owner.kind, props.owner.slug)),
    isReady: () =>
      isDetailQueryReady(queryClient, sourceDetailQueryOptions(props.owner.kind, props.owner.slug)),
    render: () => <OwnedItemDefinitionCard {...props} />,
  }
  return (
    <ResourceHoverAnchor card={card} hasInlineText={hasInlineText}>
      <SearchText text={props.name} words={words} />
    </ResourceHoverAnchor>
  )
}

function OwnedItemDefinitionCard({
  target,
  name,
  slug,
  owner,
  onOpenItem,
}: ItemDefinitionAnchorProps): JSX.Element {
  const query = useQuery(sourceDetailQueryOptions(owner.kind, owner.slug))
  const status = itemDefinitionStatus(
    target,
    query.error
      ? {
          state: 'failed',
          error: query.error,
          path: apiDetailPath(owner.kind === 'vendor' ? 'vendors' : 'crafting-systems', owner.slug),
          onRetry: () => void query.refetch(),
        }
      : { state: query.isPending ? 'loading' : 'unavailable' },
  )
  if (target === 'itemList') {
    const list = query.data?.itemLists.find((list) => list.slug === slug)
    return list ? (
      <ItemListHoverCard list={list} onOpenItem={onOpenItem} />
    ) : (
      <ItemListHoverCard list={null} name={name} status={status} />
    )
  }
  const rule = query.data?.itemRules.find((rule) => rule.slug === slug)
  return rule ? (
    <ItemRuleHoverCard rule={rule} />
  ) : (
    <ItemRuleHoverCard rule={null} name={name} status={status} />
  )
}
