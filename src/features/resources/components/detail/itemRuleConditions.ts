import type { ItemRuleDefinition } from '../../queries/sources'

export const ITEM_RULE_FACT_LABELS = {
  category: 'Category',
  equipment_slot: 'Slot',
  item_type: 'Item type',
}

export function itemRuleAlternativeLabel(
  alternative: ItemRuleDefinition['alternatives'][number],
): string {
  if (alternative.conditions.length === 0) return 'Any item'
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
