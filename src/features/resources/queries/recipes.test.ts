import { expect, it } from 'vitest'
import type { ApiAugment, ApiCraftingSystemDetail } from '../../../lib/api'
import { API_RESPONSE_ERROR } from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import slaveLordsResponse from './fixtures/crafting-system-slave-lords-crafting.json'
import stoneResponse from './fixtures/crafting-system-stone-of-change.json'
import dampenedResponse from './fixtures/crafting-system-dampened.json'
import zhentarimResponse from './fixtures/crafting-system-zhentarim-attuned.json'
import tomeResponse from './fixtures/crafting-system-tome-of-untold-legends.json'
import weaponryResponse from './fixtures/crafting-system-weaponry-of-the-golden-age.json'
import alchemicalResponse from './fixtures/crafting-system-alchemical-crafting.json'
import runeArmResetResponse from './fixtures/crafting-system-rune-arm-reset.json'
import augmentResponse from './fixtures/augment-alluring-elocution.json'
import { toCraftingSystem } from './sources'
import { toAugmentSummary } from './items'

const systems = [
  slaveLordsResponse,
  stoneResponse,
  dampenedResponse,
  zhentarimResponse,
  tomeResponse,
  weaponryResponse,
  alchemicalResponse,
  runeArmResetResponse,
].map(apiFixture)
const augment = apiFixture(augmentResponse)

const costLineFields = ({
  kind,
  slug,
  name,
  quantity,
}: {
  kind: string
  slug: string
  name: string
  quantity: number
}): { kind: string; slug: string; name: string; quantity: number } => ({
  kind,
  slug,
  name,
  quantity,
})

it.each(systems)(
  'maps every $name recipe without dropping outputs or either cost group',
  (system) => {
    const recipes = toCraftingSystem(system as ApiCraftingSystemDetail).recipes
    expect(recipes).toEqual(
      system.recipes.map((recipe) => ({
        name: recipe.option,
        tier: recipe.tier,
        step: recipe.step,
        systemName: null,
        outputs: [
          ...recipe.items.map(({ name }) => ({ kind: 'item', name })),
          ...recipe.augments.map(({ name }) => ({ kind: 'augment', name })),
          ...recipe.set_options.map(({ set, name }) => ({ kind: 'setOption', setName: set, name })),
          ...recipe.grants_sockets.map((socket) => ({
            kind: 'socket',
            socket: {
              slotTypeSlug: socket.slot_type_slug,
              label: socket.label,
              family: socket.family,
              qualifier: socket.qualifier,
            },
          })),
          ...(recipe.yields_ingredient === null
            ? []
            : [{ kind: 'ingredient', name: recipe.yields_ingredient }]),
        ],
        ownCostLines: recipe.cost.filter((line) => !line.from_step).map(costLineFields),
        stepCostLines: recipe.cost.filter((line) => line.from_step).map(costLineFields),
        consumedOutputs: recipe.consumed_outputs,
      })),
    )
    expect(recipes.map((recipe) => [...recipe.ownCostLines, ...recipe.stepCostLines])).toEqual(
      system.recipes.map((recipe) => recipe.cost.map(costLineFields)),
    )
  },
)

it('maps every captured augment entry to the same recipe contract without inferred outputs', () => {
  expect(toAugmentSummary(augment as ApiAugment).recipes).toEqual(
    augment.crafting.map((recipe) => ({
      name: recipe.option,
      tier: recipe.tier,
      step: recipe.step,
      systemName: recipe.system,
      outputs: [],
      ownCostLines: recipe.cost.filter((line) => !line.from_step).map(costLineFields),
      stepCostLines: recipe.cost.filter((line) => line.from_step).map(costLineFields),
      consumedOutputs: recipe.consumed_outputs,
    })),
  )
})

it.each(['step', 'consumed_outputs', 'yields_ingredient'] as const)(
  'maps an omitted optional %s field as absent',
  (field) => {
    const system = structuredClone(systems[0])
    Reflect.deleteProperty(system.recipes[0], field)
    const recipe = toCraftingSystem(system as ApiCraftingSystemDetail).recipes[0]
    expect(recipe).toMatchObject({
      step: field === 'step' ? null : systems[0].recipes[0].step,
      consumedOutputs: null,
    })
    expect(recipe.outputs).toEqual(
      systems[0].recipes[0].augments.map(({ name }) => ({ kind: 'augment', name })),
    )
  },
)

it.each([
  ['option', undefined],
  ['tier', undefined],
  ['cost', undefined],
  ['augments', undefined],
  ['items', undefined],
  ['set_options', null],
  ['grants_sockets', 1],
  ['step', 1],
  ['consumed_outputs', '2'],
  ['yields_ingredient', 1],
] as const)('rejects a malformed recipe %s (%s)', (field, value) => {
  const system = structuredClone(systems[0])
  Object.assign(system.recipes[0], { [field]: value })
  expect(() => toCraftingSystem(system as ApiCraftingSystemDetail)).toThrow(
    `Invalid response for /v1/crafting-systems/${system.slug}: recipes[0].${field}`,
  )
})

it.each([undefined, null, 'true'])(
  'rejects an invalid from_step (%s) instead of dropping its cost',
  (value) => {
    const system = structuredClone(systems[0])
    Object.assign(system.recipes[0].cost[0], { from_step: value })
    expect(() => toCraftingSystem(system as ApiCraftingSystemDetail)).toThrow(
      expect.objectContaining({
        kind: API_RESPONSE_ERROR,
        message: `Invalid response for /v1/crafting-systems/${system.slug}: recipes[0].cost[0].from_step`,
      }),
    )
  },
)

for (const [collection, field] of [
  ['items', 'name'],
  ['augments', 'name'],
  ['set_options', 'set'],
  ['set_options', 'name'],
  ['grants_sockets', 'label'],
] as const) {
  it(`rejects a missing ${collection} ${field} instead of making an undefined label`, () => {
    const system = structuredClone(
      systems.find((system) => system.recipes.some((recipe) => recipe[collection].length > 0))!,
    )
    const recipeIndex = system.recipes.findIndex((recipe) => recipe[collection].length > 0)
    Reflect.deleteProperty(system.recipes[recipeIndex][collection][0], field)
    expect(() => toCraftingSystem(system as ApiCraftingSystemDetail)).toThrow(
      `Invalid response for /v1/crafting-systems/${system.slug}: recipes[${recipeIndex}].${collection}[0].${field}`,
    )
  })
}
