import {
  assertApiResponseFields,
  type ApiCraftingRecipeEntry,
  type ApiCraftingSystemRecipe,
  type ApiCraftingTier,
} from '../../../lib/api'
import type { CostLine } from '../../../lib/costLine'
import { toEntityReference } from './entityReferences'
import { toCostLine } from './costLines'
import { toSocket, type Socket } from './sockets'

export type RecipeOutput =
  | { kind: 'item'; name: string }
  | { kind: 'augment'; name: string }
  | { kind: 'setOption'; setName: string; name: string }
  | { kind: 'socket'; socket: Socket }
  | { kind: 'ingredient'; name: string }

export interface Recipe {
  name: string
  tier: ApiCraftingTier
  recipeGroup: string | null
  systemName: string | null
  outputs: RecipeOutput[]
  costLines: CostLine[]
  consumedOutputs: number | null
}

function toRecipe(
  response: ApiCraftingRecipeEntry | ApiCraftingSystemRecipe,
  path: string,
  prefix: string,
): Recipe {
  assertApiResponseFields(
    response,
    path,
    { option: 'string', tier: 'string', cost: 'array' },
    prefix,
  )
  const recipeGroup = response.recipe_group ?? null
  const consumedOutputs = response.consumed_outputs ?? null
  assertApiResponseFields(
    { recipe_group: recipeGroup, consumed_outputs: consumedOutputs },
    path,
    { recipe_group: 'nullable-string', consumed_outputs: 'nullable-number' },
    prefix,
  )
  const costLines = response.cost.map((line, index) =>
    toCostLine(line, path, `${prefix}cost[${index}].`),
  )
  return {
    name: response.option,
    tier: response.tier,
    recipeGroup,
    systemName: null,
    outputs: [],
    costLines,
    consumedOutputs,
  }
}

export function toCraftingSystemRecipe(
  response: ApiCraftingSystemRecipe,
  path: string,
  prefix: string,
): Recipe {
  const recipe = toRecipe(response, path, prefix)
  assertApiResponseFields(
    response,
    path,
    { items: 'array', augments: 'array', set_options: 'array', grants_sockets: 'array' },
    prefix,
  )
  const ingredient = response.yields_ingredient ?? null
  assertApiResponseFields(
    { yields_ingredient: ingredient },
    path,
    { yields_ingredient: 'nullable-string' },
    prefix,
  )
  return {
    ...recipe,
    outputs: [
      ...response.items.map((item, index): RecipeOutput => {
        const reference = toEntityReference(item, path, `${prefix}items[${index}].`)
        return { kind: 'item', name: reference.name }
      }),
      ...response.augments.map((augment, index): RecipeOutput => {
        const reference = toEntityReference(augment, path, `${prefix}augments[${index}].`)
        return { kind: 'augment', name: reference.name }
      }),
      ...response.set_options.map((option, index): RecipeOutput => {
        assertApiResponseFields(option, path, { name: 'string' }, `${prefix}set_options[${index}].`)
        return {
          kind: 'setOption',
          setName: toEntityReference(option.set, path, `${prefix}set_options[${index}].set.`).name,
          name: option.name,
        }
      }),
      ...response.grants_sockets.map((socket, index): RecipeOutput => ({
        kind: 'socket',
        socket: toSocket(socket, path, `${prefix}grants_sockets[${index}].`),
      })),
      ...(ingredient === null ? [] : [{ kind: 'ingredient' as const, name: ingredient }]),
    ],
  }
}

export function toCraftingRecipeEntry(
  response: ApiCraftingRecipeEntry,
  path: string,
  prefix: string,
): Recipe {
  const recipe = toRecipe(response, path, prefix)
  assertApiResponseFields(response, path, { system: 'string' }, prefix)
  return { ...recipe, systemName: response.system }
}
