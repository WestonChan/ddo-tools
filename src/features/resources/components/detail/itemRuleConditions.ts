import type { ItemRuleDefinition } from '../../queries/sources'

export const ITEM_RULE_FACT_LABELS = {
  category: 'Category',
  equipment_slot: 'Slot',
  item_type: 'Item type',
}

export function itemRuleConditionSection(alternatives: ItemRuleDefinition['alternatives']): {
  heading: string
  entries: string[]
} {
  if (alternatives.some((alternative) => alternative.conditions.length === 0))
    return { heading: 'Accepts', entries: ['Any item'] }
  return {
    heading: 'Any item that is',
    entries: alternatives.map(
      (alternative, index) => `${index === 0 ? '' : 'or '}${itemRuleAlternativeLabel(alternative)}`,
    ),
  }
}

function itemRuleAlternativeLabel(alternative: ItemRuleDefinition['alternatives'][number]): string {
  return alternative.conditions
    .map(({ fact, values }) => {
      const label = Object.hasOwn(ITEM_RULE_FACT_LABELS, fact)
        ? ITEM_RULE_FACT_LABELS[fact as keyof typeof ITEM_RULE_FACT_LABELS]
        : fact
      const joinedValues =
        values.length < 2
          ? values.join('')
          : `${values.slice(0, -1).join(', ')} or ${values.at(-1)}`
      return `${label}: ${joinedValues}`
    })
    .join(' and ')
}
