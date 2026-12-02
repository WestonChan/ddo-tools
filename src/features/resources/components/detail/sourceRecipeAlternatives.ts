import type { ItemSource } from '../../queries/items'
import type { Recipe } from '../../queries/recipes'

export function sourceRecipeAlternatives(source: ItemSource): Recipe[][] {
  const alternatives = new Map<string, Recipe[]>()
  for (const recipe of source.recipes) {
    const lines = [...recipe.ownCostLines, ...recipe.stepCostLines]
      .map(({ kind, slug, quantity }) => JSON.stringify([kind, slug, quantity]))
      .sort()
    const key = JSON.stringify([lines, recipe.consumedOutputs ?? 0])
    const group = alternatives.get(key)
    if (group) group.push(recipe)
    else alternatives.set(key, [recipe])
  }
  return [...alternatives.values()]
}
