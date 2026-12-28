import {
  assertApiResponseFields,
  type ApiCraftingRecipeEntry,
  type ApiCraftingSystemRecipe,
  type ApiCraftingTier,
  type Slug,
} from '../../../lib/api'
import type { CostLine } from '../../../lib/costLine'
import { toEntityReference, type EntityReference } from './entityReferences'
import { toCostLine } from './costLines'
import { toSocket, type Socket } from './sockets'

export type RecipeOutput =
  | ({ kind: 'item' } & EntityReference)
  | ({ kind: 'augment' } & EntityReference)
  | {
      kind: 'setOption'
      item: EntityReference | null
      choiceNames: string[]
      doesVaryByItem: boolean
    }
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
    {
      items: 'array',
      augments: 'array',
      set_options: 'array',
      upgrades_items: 'array',
      grants_sockets: 'array',
    },
    prefix,
  )
  const ingredient = response.yields_ingredient ?? null
  assertApiResponseFields(
    { yields_ingredient: ingredient },
    path,
    { yields_ingredient: 'nullable-string' },
    prefix,
  )
  const upgradedItems = response.upgrades_items.map((item, index) =>
    toEntityReference(item, path, `${prefix}upgrades_items[${index}].`),
  )
  const choiceNames = new Set<string>()
  const choiceNamesBySet = new Map<Slug, Set<string>>()
  for (const [index, option] of response.set_options.entries()) {
    const optionPrefix = `${prefix}set_options[${index}].`
    assertApiResponseFields(option, path, { name: 'string' }, optionPrefix)
    const { slug } = toEntityReference(option.set, path, `${optionPrefix}set.`)
    choiceNames.add(option.name)
    choiceNamesBySet.set(slug, (choiceNamesBySet.get(slug) ?? new Set()).add(option.name))
  }
  return {
    ...recipe,
    outputs: [
      ...response.items.map((item, index): RecipeOutput => {
        const reference = toEntityReference(item, path, `${prefix}items[${index}].`)
        return { kind: 'item', ...reference }
      }),
      ...response.augments.map((augment, index): RecipeOutput => {
        const reference = toEntityReference(augment, path, `${prefix}augments[${index}].`)
        return { kind: 'augment', ...reference }
      }),
      ...(choiceNames.size === 0
        ? []
        : [
            {
              kind: 'setOption' as const,
              item: upgradedItems.length === 1 ? upgradedItems[0] : null,
              choiceNames: [...choiceNames],
              doesVaryByItem: [...choiceNamesBySet.values()].some(
                (names) => names.size < choiceNames.size,
              ),
            },
          ]),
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
