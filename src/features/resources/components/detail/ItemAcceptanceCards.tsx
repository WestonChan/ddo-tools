import { useQuery } from '@tanstack/react-query'
import type { CardReference } from './cardReferences'
import { sourceDetailQueryOptions } from '../../queries/useItems'
import { itemDefinitionStatus } from './itemDefinitionStatus'
import type { ReactNode } from 'react'
import type { ItemListDefinition, ItemRuleDefinition } from '../../queries/sources'
import { apiDetailPath, type Slug } from '../../../../lib/api'
import { detailCardSection, type DetailCardDefinition } from '../../../../components'
import { RuleAlternativesView, LinkedItemsView } from './ResourceCardViews'
import { useOpenItemFromCard } from './useOpenItemFromCard'
import { itemRuleConditionSection } from './itemRuleConditions'
import { formattedItemCount, itemCountLabel } from './itemCountLabel'
import { resourceStatusDefinition } from './resourceStatusDefinition'

export type ItemListCardProps = (
  { list: ItemListDefinition } | { list: null; name: string; status: ReactNode }
) & {
  onOpenItem?: (slug: Slug, name: string) => void
}

export type ItemRuleCardProps =
  { rule: ItemRuleDefinition } | { rule: null; name: string; status: ReactNode }

export function useOwnedItemDefinition({
  kind: target,
  name,
  slug,
  owner,
  onOpenItem,
}: CardReference<'itemList' | 'itemRule'>): DetailCardDefinition {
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
  const openItem = useOpenItemFromCard(onOpenItem)
  if (target === 'itemList') {
    const list = query.data?.itemLists.find((list) => list.slug === slug)
    return itemListDefinition(list ? { list } : { list: null, name, status }, openItem)
  }
  const rule = query.data?.itemRules.find((rule) => rule.slug === slug)
  return itemRuleDefinition(rule ? { rule } : { rule: null, name, status })
}
export function itemListDefinition(
  props: ItemListCardProps,
  openItem: ReturnType<typeof useOpenItemFromCard>,
): DetailCardDefinition {
  if (props.list === null)
    return resourceStatusDefinition({
      kicker: 'Item list',
      name: props.name,
      status: props.status,
      facts: [],
    })
  const list = props.list
  return {
    kicker: 'Item list',
    name: list.name,
    facts: [{ label: 'Items', value: formattedItemCount(list.items.length) }],
    sections: [
      detailCardSection({
        key: 'items',
        heading: 'Any of these items',
        entries: list.items.map((item) => ({ ...item, onOpenItem: openItem })),
        FullView: LinkedItemsView,
        briefEntryLimit: 5,
      }),
    ],
  }
}

export function itemRuleDefinition(props: ItemRuleCardProps): DetailCardDefinition {
  if (props.rule === null)
    return resourceStatusDefinition({
      kicker: 'Item rule',
      name: props.name,
      status: props.status,
      facts: [],
    })
  const rule = props.rule
  const conditions = itemRuleConditionSection(rule.alternatives)
  return {
    kicker: 'Item rule',
    name: rule.name,
    facts: [
      ...(rule.requirement === null ? [] : [{ label: 'Requires', value: rule.requirement }]),
      { label: 'Matches', value: itemCountLabel(rule.itemCount) },
    ],
    sections: [
      detailCardSection({
        key: 'alternatives',
        ...conditions,
        FullView: RuleAlternativesView,
      }),
    ],
  }
}
