import type { Recipe } from '../../queries/recipes'
import type { RECIPE_ROW_PARTS } from './recipeRowParts'
import { sentenceCased } from './sentenceCased'

export function recipeHeading(recipe: Recipe): {
  shape: (typeof RECIPE_ROW_PARTS.heading.variants)[number]
  text: string
} {
  const tier = recipe.tier === 'any' ? '' : sentenceCased(recipe.tier)
  if (!recipe.recipeGroup) return { shape: tier ? 'tier' : 'none', text: tier }
  if (!tier) return { shape: 'group', text: recipe.recipeGroup }
  if (recipe.recipeGroup.toLowerCase().split(/\W+/).includes(recipe.tier))
    return { shape: 'groupNamesTier', text: recipe.recipeGroup }
  return { shape: 'tierAndGroup', text: `${tier} · ${recipe.recipeGroup}` }
}
