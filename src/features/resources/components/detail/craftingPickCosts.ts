import type { EffectRow } from './effectRows'
import type { SocketPicks } from './socketPicks'
import type { AugmentSummary, SlotOption } from '../../queries/items'
import { recipeAlternatives, type RecipeAlternative } from './recipeAlternatives'

interface CraftingPickCost {
  row: EffectRow
  choice: AugmentSummary | SlotOption
  alternatives: RecipeAlternative[]
  index: number
}

export function craftingPickCosts(
  rows: readonly EffectRow[],
  picks: SocketPicks,
): CraftingPickCost[] {
  return rows.flatMap((row) => {
    const pick = row.socketKey ? picks.get(row.socketKey) : undefined
    if (!row.socket || !pick || row.socket.definition.kind === 'random_effect') return []
    const choice = pick.kind === 'option' ? pick.option : pick.augment
    const alternatives = recipeAlternatives(choice.recipes)
    const index = Math.max(
      0,
      alternatives.findIndex((alternative) => alternative.positions.includes(pick.recipePosition)),
    )
    return [{ row, choice, alternatives, index }]
  })
}
