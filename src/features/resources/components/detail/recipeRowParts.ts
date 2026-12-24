import type { ComponentType } from 'react'
import type {
  ApiCraftingRecipeEntry,
  ApiCraftingSystemRecipe,
  ApiOptionCraftingRecipe,
} from '../../../../lib/api'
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
    systemKeys: ['option', 'tier', 'recipe_group'],
    augmentKeys: ['option', 'tier', 'recipe_group'],
    variants: ['groupNamesTier', 'tierAndGroup', 'tier', 'group', 'none'],
    View: RecipeHeading,
  },
  system: {
    systemKeys: [],
    augmentKeys: ['system'],
    View: RecipeSystem,
  },
  makes: {
    systemKeys: ['items', 'augments', 'set_options', 'upgrades_items', 'yields_ingredient'],
    augmentKeys: [],
    variants: [
      'item',
      'augment',
      'setOption',
      'sharedSetOption',
      'varyingSetOption',
      'ingredient',
      'folded',
      'none',
    ],
    View: RecipeMakes,
  },
  adds: {
    systemKeys: ['grants_sockets'],
    augmentKeys: [],
    variants: ['augmentSlot', 'craftingSlot', 'none'],
    View: RecipeAdds,
  },
  costs: {
    systemKeys: ['cost', 'consumed_outputs'],
    augmentKeys: ['cost', 'consumed_outputs'],
    variants: ['lines', 'none', 'consumedOutputs'],
    View: RecipeCosts,
  },
} as const satisfies Record<string, RecipeRowPart>

export const RECIPE_UNSHOWN_KEYS = {
  system: ['grants_slot', 'note', 'slot', 'unlocks', 'yields_ingredient_slug'],
  augment: [],
  option: ['upgrades_items'],
} as const satisfies {
  system: readonly (keyof ApiCraftingSystemRecipe)[]
  augment: readonly (keyof ApiCraftingRecipeEntry)[]
  option: readonly (keyof ApiOptionCraftingRecipe)[]
}
