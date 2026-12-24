import type { Recipe } from '../../queries/recipes'
import type { RECIPE_ROW_PARTS } from './recipeRowParts'
import { sentenceCased } from './sentenceCased'

export function recipeHeading(recipe: Recipe): {
  shape: (typeof RECIPE_ROW_PARTS.heading.variants)[number]
  facts: string[]
} {
  const tier = recipe.tier === 'any' ? '' : sentenceCased(recipe.tier)
  if (!recipe.recipeGroup)
    return tier ? { shape: 'tier', facts: [tier] } : { shape: 'none', facts: [] }
  if (!tier) return { shape: 'group', facts: [recipe.recipeGroup] }
  if (recipe.recipeGroup.toLowerCase().split(/\W+/).includes(recipe.tier))
    return { shape: 'groupNamesTier', facts: [recipe.recipeGroup] }
  return { shape: 'tierAndGroup', facts: [tier, recipe.recipeGroup] }
}
