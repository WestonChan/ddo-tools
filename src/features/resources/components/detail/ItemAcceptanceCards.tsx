import type { JSX } from 'react'
import type { ItemListDefinition, ItemRuleDefinition } from '../../queries/sources'
import type { Slug } from '../../../../lib/api'
import {
  StructuredDetailCard,
  detailCardSection,
  type DetailCardDefinition,
} from '../../../../components'
import { LinkedItemsView } from './ResourceHoverCards'
import { useOpenItemFromCard } from './useOpenItemFromCard'
import { itemRuleAlternativeLabel } from './itemRuleConditions'

type ItemListCardProps = {
  list: ItemListDefinition
  onOpenItem?: (slug: Slug, name: string) => void
}

type ItemRuleCardProps = { rule: ItemRuleDefinition }

function useItemListDefinition({ list, onOpenItem }: ItemListCardProps): DetailCardDefinition {
  const openItem = useOpenItemFromCard(onOpenItem)
  return {
    kicker: 'Item list',
    name: list.name,
    facts: [{ label: 'Items', value: list.items.length }],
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

function useItemRuleDefinition({ rule }: ItemRuleCardProps): DetailCardDefinition {
  return {
    kicker: 'Item rule',
    name: rule.name,
    facts: [
      ...(rule.requirement === null ? [] : [{ label: 'Requires', value: rule.requirement }]),
      { label: 'Matches', value: `${rule.itemCount.toLocaleString('en-US')} items` },
    ],
    sections: [
      detailCardSection({
        key: 'alternatives',
        heading: 'Any item that is',
        entries: rule.alternatives,
        FullView: RuleAlternativesView,
      }),
    ],
  }
}

function RuleAlternativesView({
  entries,
}: {
  entries: readonly ItemRuleDefinition['alternatives'][number][]
}): JSX.Element {
  return (
    <div className="resources-hover-rows">
      {entries.map((alternative, index) => (
        <div
          key={index}
          className="resources-hover-row hover-card-row resources-item-rule-alternative"
        >
          {index === 0 ? '' : 'or '}
          {itemRuleAlternativeLabel(alternative)}
        </div>
      ))}
    </div>
  )
}

export function ItemRuleDetailCard(props: ItemRuleCardProps): JSX.Element {
  const definition = useItemRuleDefinition(props)
  return <StructuredDetailCard variant="pane" {...definition} />
}

export function ItemRuleHoverCard(props: ItemRuleCardProps): JSX.Element {
  const definition = useItemRuleDefinition(props)
  return <StructuredDetailCard variant="hover" {...definition} />
}
