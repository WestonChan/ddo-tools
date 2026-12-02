import {
  assertApiResponseFields,
  type ApiCraftingRecipeEntry,
  type ApiCraftingSystemRecipe,
  type ApiCraftingTier,
} from '../../../lib/api'
import type { CostLine } from '../../../lib/costLine'
import { toCostLine } from './costLines'

export type RecipeOutput =
  | { kind: 'item'; name: string }
  | { kind: 'augment'; name: string }
  | { kind: 'setOption'; setName: string; name: string }
  | { kind: 'socket'; label: string }
  | { kind: 'ingredient'; name: string }

export interface Recipe {
  name: string
  tier: ApiCraftingTier
  step: string | null
  systemName: string | null
  outputs: RecipeOutput[]
  ownCostLines: CostLine[]
  stepCostLines: CostLine[]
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
  const step = response.step ?? null
  const consumedOutputs = response.consumed_outputs ?? null
  assertApiResponseFields(
    { step, consumed_outputs: consumedOutputs },
    path,
    { step: 'nullable-string', consumed_outputs: 'nullable-number' },
    prefix,
  )
  const ownCostLines: CostLine[] = []
  const stepCostLines: CostLine[] = []
  response.cost.forEach((line, index) => {
    const linePrefix = `${prefix}cost[${index}].`
    const cost = toCostLine(line, path, linePrefix)
    assertApiResponseFields(line, path, { from_step: 'boolean' }, linePrefix)
    const costLines = line.from_step ? stepCostLines : ownCostLines
    costLines.push(cost)
  })
  return {
    name: response.option,
    tier: response.tier,
    step,
    systemName: null,
    outputs: [],
    ownCostLines,
    stepCostLines,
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
        assertApiResponseFields(item, path, { name: 'string' }, `${prefix}items[${index}].`)
        return { kind: 'item', name: item.name }
      }),
      ...response.augments.map((augment, index): RecipeOutput => {
        assertApiResponseFields(augment, path, { name: 'string' }, `${prefix}augments[${index}].`)
        return { kind: 'augment', name: augment.name }
      }),
      ...response.set_options.map((option, index): RecipeOutput => {
        assertApiResponseFields(
          option,
          path,
          { set: 'string', name: 'string' },
          `${prefix}set_options[${index}].`,
        )
        return { kind: 'setOption', setName: option.set, name: option.name }
      }),
      ...response.grants_sockets.map((socket, index): RecipeOutput => {
        assertApiResponseFields(
          socket,
          path,
          { label: 'string' },
          `${prefix}grants_sockets[${index}].`,
        )
        return { kind: 'socket', label: socket.label }
      }),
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
