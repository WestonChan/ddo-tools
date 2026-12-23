import type { EffectRow } from './effectRows'
import type { SocketPicks } from './socketPicks'
import type { AugmentSummary, SlotOption } from '../../queries/items'
import { recipeAlternatives, type RecipeAlternative } from './recipeAlternatives'
import { costLineKey, createCostLine, type CostLine } from '../../../../lib/costLine'

export interface CraftingPickCost {
  row: EffectRow
  choice: AugmentSummary | SlotOption
  alternatives: RecipeAlternative[]
  index: number
  hasCost: boolean
  noRecipeReason: string | null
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
    return [
      {
        row,
        choice,
        alternatives,
        index,
        hasCost: alternatives.some((alternative) => alternative.recipes[0].costLines.length > 0),
        noRecipeReason: pick.kind === 'option' ? pick.option.noRecipeReason : null,
      },
    ]
  })
}

export function craftingCostTotals(groups: readonly (readonly CostLine[])[]): CostLine[] {
  const totals = new Map<string, CostLine>()
  for (const lines of groups)
    for (const line of lines) {
      const key = costLineKey(line)
      totals.set(
        key,
        createCostLine(
          line.kind,
          line.slug,
          line.name,
          (totals.get(key)?.quantity ?? 0) + line.quantity,
        ),
      )
    }
  return [...totals.values()].sort(
    (left, right) => right.quantity - left.quantity || left.name.localeCompare(right.name),
  )
}

export const FIRST_TOTAL_LINE_COUNT = 5
const MAXIMUM_RECIPE_CHOICE_COUNT = 1024

function recipeChoices(picks: readonly CraftingPickCost[]): (readonly CostLine[])[][] | null {
  let choices: (readonly CostLine[])[][] = [[]]
  for (const { alternatives } of picks) {
    const recipeCosts = alternatives.length
      ? alternatives.map(({ recipes }) => recipes[0].costLines)
      : [[]]
    if (choices.length * recipeCosts.length > MAXIMUM_RECIPE_CHOICE_COUNT) return null
    choices = choices.flatMap((choice) => recipeCosts.map((costLines) => [...choice, costLines]))
  }
  return choices
}

export function possibleTotalLines(
  picks: readonly CraftingPickCost[],
): { first: string[][]; rest: string[][] } | null {
  const choices = recipeChoices(picks)
  if (!choices) return null
  const first = new Map<string, string[]>()
  const rest = new Map<string, string[]>()
  for (const choice of choices) {
    const keys = craftingCostTotals(choice).map(costLineKey)
    const firstKeys = keys.slice(0, FIRST_TOTAL_LINE_COUNT)
    const restKeys = keys.slice(FIRST_TOTAL_LINE_COUNT)
    first.set(firstKeys.join(), firstKeys)
    rest.set(restKeys.join(), restKeys)
  }
  return { first: [...first.values()], rest: [...rest.values()] }
}
