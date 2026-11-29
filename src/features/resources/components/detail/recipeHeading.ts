import type { Recipe } from '../../queries/recipes'
import type { RECIPE_ROW_PARTS } from './recipeRowParts'
import { sentenceCased } from './sentenceCased'

export function recipeHeading(recipe: Recipe): {
  shape: (typeof RECIPE_ROW_PARTS.heading.variants)[number]
  text: string
} {
  const tier = recipe.tier === 'any' ? '' : sentenceCased(recipe.tier)
  if (!recipe.step) return { shape: tier ? 'tier' : 'none', text: tier }
  if (!tier) return { shape: 'step', text: recipe.step }
  if (recipe.step.toLowerCase().split(/\W+/).includes(recipe.tier))
    return { shape: 'stepNamesTier', text: recipe.step }
  return { shape: 'tierAndStep', text: `${tier} · ${recipe.step}` }
}
