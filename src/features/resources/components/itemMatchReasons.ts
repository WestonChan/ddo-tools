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

export function itemMatchReasons(
  item: ItemSummary,
  columns: readonly string[],
): { key: string; text: string; names: string; words: readonly string[] }[] {
  if (!item.matched) return []
  const cells = [item.name]
  if (columns.includes('slot')) cells.push(item.equipmentSlot)
  if (columns.includes('pack') && item.pack) cells.push(item.pack)
  const shown = searchText(cells.join(' ')).normalized
  const reasons = new Map<string, ItemReason>()
  for (const reason of item.matched.reasons) {
    if (reason.filters.length || reason.words.some((word) => !shown.includes(word)))
      reasons.set(reasonKey(reason.source), reason)
  }
  const words = item.matched.search?.words ?? []
  return [...reasons].map(([key, reason]) => ({
    key,
    text: reason.text,
    names: [...new Set(reason.matchingNames)].join(', '),
    words: reason.filters.length
      ? [...words, ...searchText(reason.filters.map((filter) => filter.value).join(' ')).words]
      : words,
  }))
}
