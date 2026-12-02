import type { ComponentType } from 'react'
import type { ApiCraftingRecipeEntry, ApiCraftingSystemRecipe } from '../../../../lib/api'
import {
  RecipeHeading,
  RecipeSystem,
  RecipeMakes,
  RecipeAdds,
  RecipeCosts,
  type RecipeRowProps,
} from './RecipeRowViews'

type RecipeRowPart = {
  systemKeys: readonly (keyof ApiCraftingSystemRecipe)[]
  augmentKeys: readonly (keyof ApiCraftingRecipeEntry)[]
  View: ComponentType<RecipeRowProps>
  variants?: readonly string[]
}

export const RECIPE_ROW_PARTS = {
  heading: {
    systemKeys: ['option', 'tier', 'step'],
    augmentKeys: ['option', 'tier', 'step'],
    variants: ['stepNamesTier', 'tierAndStep', 'tier', 'step', 'none'],
    View: RecipeHeading,
  },
  system: {
    systemKeys: [],
    augmentKeys: ['system'],
    View: RecipeSystem,
  },
  makes: {
    systemKeys: ['items', 'augments', 'set_options', 'yields_ingredient'],
    augmentKeys: [],
    variants: ['item', 'augment', 'setOption', 'ingredient', 'none'],
    View: RecipeMakes,
  },
  adds: {
    systemKeys: ['grants_sockets'],
    augmentKeys: [],
    variants: ['socket', 'none'],
    View: RecipeAdds,
  },
  costs: {
    systemKeys: ['cost', 'consumed_outputs'],
    augmentKeys: ['cost', 'consumed_outputs'],
    variants: ['own', 'step', 'both', 'none', 'consumedOutputs'],
    View: RecipeCosts,
  },
} as const satisfies Record<string, RecipeRowPart>

export const RECIPE_UNSHOWN_KEYS = {
  system: ['cost_from_step', 'grants_slot', 'note', 'slot', 'unlocks', 'yields_ingredient_slug'],
  augment: ['cost_from_step'],
} as const satisfies {
  system: readonly (keyof ApiCraftingSystemRecipe)[]
  augment: readonly (keyof ApiCraftingRecipeEntry)[]
}
