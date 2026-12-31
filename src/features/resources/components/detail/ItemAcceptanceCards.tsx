import { useQuery } from '@tanstack/react-query'
import type { CardReference } from './cardReferences'
import { sourceDetailQueryOptions } from '../../queries/useItems'
import { itemDefinitionStatus } from './itemDefinitionStatus'
import type { ReactNode } from 'react'
import type { ItemListDefinition, ItemRuleDefinition } from '../../queries/sources'
import { apiDetailPath, type Slug } from '../../../../lib/api'
import type { ResourceDefinition } from './ResourceCard'
import { useOpenItemFromCard } from './useOpenItemFromCard'
import { itemRuleConditionSection } from './itemRuleConditions'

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
}: CardReference<'itemList' | 'itemRule'>): ResourceDefinition {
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
): ResourceDefinition {
  if (props.list === null)
    return resourceStatusDefinition({
      kind: 'itemList',
      name: props.name,
      status: props.status,
    })
  const list = props.list
  return {
    kind: 'itemList',
    name: list.name,
    facts: { items: list.items.length },
    itemsHeading: 'Any of these items',
    sections: {
      items: list.items.map(({ name, slug }) => ({
        name,
        card: { kind: 'item', slug, onOpenItem: openItem },
      })),
    },
  }
}

export function itemRuleDefinition(props: ItemRuleCardProps): ResourceDefinition {
  if (props.rule === null)
    return resourceStatusDefinition({
      kind: 'itemRule',
      name: props.name,
      status: props.status,
    })
  const rule = props.rule
  const conditions = itemRuleConditionSection(rule.alternatives)
  return {
    kind: 'itemRule',
    name: rule.name,
    facts: {
      ...(rule.requirement === null ? {} : { requires: rule.requirement }),
      matches: rule.itemCount,
    },
    ruleHeading: conditions.heading,
    sections: { 'rule-conditions': conditions.entries },
  }
}
