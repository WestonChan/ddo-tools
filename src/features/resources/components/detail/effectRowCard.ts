import type { NameCard } from './cardReferences'
import type { EffectRow } from './effectRows'

export function effectRowCard(row: EffectRow): NameCard | null {
  if (row.socket?.augmentSlug) return { kind: 'augment', slug: row.socket.augmentSlug }
  if (row.socket) return { cardless: row.socket.isEmpty ? 'emptySlot' : 'fixedOption' }
  if (row.headingKind === 'set' || row.choicePart === 'set')
    return { kind: 'set', slug: row.setSlug!, onOpenItem: row.onOpenItem }
  if (row.enhancement)
    return { kind: 'enchantment', enhancement: row.enhancement, originName: row.itemName }
  if (row.effect)
    return {
      kind: 'enchantment',
      effect: row.effect,
      originName: row.itemName,
      modifiers: row.modifiers,
    }
  return null
}
