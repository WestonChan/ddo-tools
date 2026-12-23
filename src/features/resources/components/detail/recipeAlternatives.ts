import { costLineKey, costLineLabel } from '../../../../lib/costLine'
import type { Recipe } from '../../queries/recipes'
import { CONSUMED_OUTPUTS_NAME } from './recipeCostLines'

export interface RecipeAlternative {
  recipes: Recipe[]
  positions: number[]
}

export function recipeAlternatives(recipes: readonly Recipe[]): RecipeAlternative[] {
  const alternatives = new Map<string, RecipeAlternative>()
  for (const [position, recipe] of recipes.entries()) {
    const lines = recipe.costLines
      .map(({ kind, slug, quantity }) => JSON.stringify([kind, slug, quantity]))
      .sort()
    const key = JSON.stringify([recipe.systemName, lines, recipe.consumedOutputs ?? 0])
    const group = alternatives.get(key)
    if (group) {
      group.recipes.push(recipe)
      group.positions.push(position)
    } else alternatives.set(key, { recipes: [recipe], positions: [position] })
  }
  return [...alternatives.values()]
}

const WORDED_LIST = new Intl.ListFormat('en-GB')

function ingredientsOnlyIn(recipe: Recipe, others: readonly Recipe[]): string[] {
  const keysElsewhere = new Set(others.flatMap((other) => other.costLines.map(costLineKey)))
  return recipe.costLines
    .filter((line) => !keysElsewhere.has(costLineKey(line)))
    .map((line) => line.name)
}

function wholeCost(recipe: Recipe): string[] {
  return [
    ...recipe.costLines.map(costLineLabel),
    ...(recipe.consumedOutputs ? [`${recipe.consumedOutputs} × ${CONSUMED_OUTPUTS_NAME}`] : []),
  ]
}

export function recipeDifferences(alternatives: readonly RecipeAlternative[]): string[] {
  const recipes = alternatives.map((alternative) => alternative.recipes[0])
  const hasSeveralPlaces = new Set(recipes.map((recipe) => recipe.systemName)).size > 1
  return recipes.map((recipe) => {
    const others = recipes.filter((other) => other !== recipe)
    const ownIngredients = ingredientsOnlyIn(recipe, others)
    const cost = ownIngredients.length ? ownIngredients : wholeCost(recipe)
    const uses = cost.length ? `uses ${WORDED_LIST.format(cost)}` : 'no cost listed'
    return hasSeveralPlaces && recipe.systemName ? `${recipe.systemName} · ${uses}` : uses
  })
}
