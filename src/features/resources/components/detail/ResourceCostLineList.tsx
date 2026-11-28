import type { JSX } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CostLineList,
  ApiErrorNotice,
  useHoverCard,
  NESTED_CARD_OPEN_DELAY_MS,
} from '../../../../components'
import { apiDetailPath, type Slug } from '../../../../lib/api'
import type { CostLine } from '../../../../lib/costLine'
import {
  sourceDetailQueryOptions,
  prefetchItemCard,
  isItemCardReady,
  isDetailQueryReady,
} from '../../queries/useItems'
import type { OpenItem } from './useOpenItemFromCard'
import { COST_LINE_TARGETS, type CostLineTarget } from './costLineTargets'
import { ResourceHoverAnchor } from './ResourceHoverAnchor'
import { ItemHoverContent } from './ResourceHoverCards'
import { ItemListHoverCard, ItemRuleHoverCard } from './ItemAcceptanceCards'

export type CostLineOwner = { kind: 'vendor' | 'craftingSystem'; slug: Slug }

type CostLineNameProps = { line: CostLine; owner: CostLineOwner | null; onOpenItem?: OpenItem }

export function ResourceCostLineList({
  costs,
  owner,
  onOpenItem,
}: {
  costs: readonly CostLine[]
  owner: CostLineOwner | null
  onOpenItem?: OpenItem
}): JSX.Element {
  return (
    <CostLineList
      costs={costs}
      name={(line) => <CostLineName line={line} owner={owner} onOpenItem={onOpenItem} />}
    />
  )
}

function CostLineName(props: CostLineNameProps): JSX.Element {
  const target = Object.hasOwn(COST_LINE_TARGETS, props.line.kind)
    ? COST_LINE_TARGETS[props.line.kind]
    : null
  if (!target || (target !== 'item' && props.owner === null)) return <>{props.line.name}</>
  return <CostLineHoverAnchor {...props} target={target} />
}

function CostLineHoverAnchor({
  line,
  owner,
  onOpenItem,
  target,
}: CostLineNameProps & { target: CostLineTarget }): JSX.Element {
  const queryClient = useQueryClient()
  const anchor = useHoverCard({
    kind: target,
    delayMs: NESTED_CARD_OPEN_DELAY_MS,
    prefetch:
      target === 'item'
        ? () => prefetchItemCard(queryClient, line.slug)
        : () => queryClient.ensureQueryData(sourceDetailQueryOptions(owner!.kind, owner!.slug)),
    isReady:
      target === 'item'
        ? () => isItemCardReady(queryClient, line.slug)
        : () => isDetailQueryReady(queryClient, sourceDetailQueryOptions(owner!.kind, owner!.slug)),
    render: () =>
      target === 'item' ? (
        <ItemHoverContent itemSlug={line.slug} onOpenItem={onOpenItem} />
      ) : (
        <OwnedItemDefinitionCard
          target={target}
          line={line}
          owner={owner!}
          onOpenItem={onOpenItem}
        />
      ),
  })
  return (
    <ResourceHoverAnchor anchor={anchor} hasInlineText>
      {line.name}
    </ResourceHoverAnchor>
  )
}

function OwnedItemDefinitionCard({
  target,
  line,
  owner,
  onOpenItem,
}: {
  target: Exclude<CostLineTarget, 'item'>
  line: CostLine
  owner: CostLineOwner
  onOpenItem?: OpenItem
}): JSX.Element {
  const query = useQuery(sourceDetailQueryOptions(owner.kind, owner.slug))
  const label = target === 'itemList' ? 'Item list' : 'Item rule'
  const status = query.error ? (
    <ApiErrorNotice
      error={query.error}
      path={apiDetailPath(owner.kind === 'vendor' ? 'vendors' : 'crafting-systems', owner.slug)}
      onRetry={() => void query.refetch()}
      missingResourceName="source"
    />
  ) : query.isPending ? (
    `Loading ${label.toLowerCase()}…`
  ) : (
    `${label} unavailable`
  )
  if (target === 'itemList') {
    const list = query.data?.itemLists.find((list) => list.slug === line.slug)
    return list ? (
      <ItemListHoverCard list={list} onOpenItem={onOpenItem} />
    ) : (
      <ItemListHoverCard list={null} name={line.name} status={status} />
    )
  }
  const rule = query.data?.itemRules.find((rule) => rule.slug === line.slug)
  return rule ? (
    <ItemRuleHoverCard rule={rule} />
  ) : (
    <ItemRuleHoverCard rule={null} name={line.name} status={status} />
  )
}
