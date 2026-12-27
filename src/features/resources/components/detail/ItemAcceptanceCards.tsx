import { SearchText } from '../../../../components'
import type { JSX, ReactNode } from 'react'
import type { ItemListDefinition, ItemRuleDefinition } from '../../queries/sources'
import type { Slug } from '../../../../lib/api'
import {
  StructuredDetailCard,
  detailCardSection,
  type DetailCardDefinition,
} from '../../../../components'
import { LinkedItemsView } from './ResourceHoverCards'
import { useOpenItemFromCard } from './useOpenItemFromCard'
import { itemRuleConditionSection } from './itemRuleConditions'
import { formattedItemCount, itemCountLabel } from './itemCountLabel'
import { resourceStatusDefinition } from './resourceStatusDefinition'

type ItemListCardProps = (
  { list: ItemListDefinition } | { list: null; name: string; status: ReactNode }
) & {
  onOpenItem?: (slug: Slug, name: string) => void
}

type ItemRuleCardProps =
  { rule: ItemRuleDefinition } | { rule: null; name: string; status: ReactNode }

function useItemListDefinition(props: ItemListCardProps): DetailCardDefinition {
  const openItem = useOpenItemFromCard(props.onOpenItem)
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

export function ItemListDetailCard(props: ItemListCardProps): JSX.Element {
  const definition = useItemListDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function ItemListHoverCard(props: ItemListCardProps): JSX.Element {
  const definition = useItemListDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}

function itemRuleDefinition(props: ItemRuleCardProps): DetailCardDefinition {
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

function RuleAlternativesView({ entries }: { entries: readonly string[] }): JSX.Element {
  return (
    <div className="resources-hover-rows">
      {entries.map((alternative, index) => (
        <div
          key={index}
          className="resources-hover-row hover-card-row resources-item-rule-alternative"
        >
          <SearchText text={alternative} />
        </div>
      ))}
    </div>
  )
}

export function ItemRuleDetailCard(props: ItemRuleCardProps): JSX.Element {
  const definition = itemRuleDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function ItemRuleHoverCard(props: ItemRuleCardProps): JSX.Element {
  const definition = itemRuleDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}
