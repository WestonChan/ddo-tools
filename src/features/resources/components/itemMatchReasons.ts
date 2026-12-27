import { searchText } from '../../../lib/searchWords'
import type { ItemSummary } from '../queries/items'
import type { ItemReason } from '../queries/itemSearchEvidence'

function reasonKey(source: ItemReason['source']): string {
  switch (source.kind) {
    case 'field':
      return source.path
    case 'effect':
      return `effect:${source.position}`
    case 'set':
      return `set:${source.slug}`
    case 'choice': {
      const { choice } = source
      return choice.kind === 'augment'
        ? `augment:${choice.slug}`
        : `option:${choice.optionSetSlug}:${choice.position}`
    }
  }
}

export function itemMatchReasons(item: ItemSummary, columns: readonly string[]): string {
  if (!item.matched) return ''
  const cells = [item.name]
  if (columns.includes('slot')) cells.push(item.equipmentSlot)
  if (columns.includes('pack') && item.pack) cells.push(item.pack)
  const shown = searchText(cells.join(' ')).normalized
  const reasons = new Map<string, string>()
  for (const { source, text, words, filters } of item.matched.reasons) {
    if (filters.length || words.some((word) => !shown.includes(word)))
      reasons.set(reasonKey(source), text)
  }
  return [...reasons.values()].join(', ')
}
