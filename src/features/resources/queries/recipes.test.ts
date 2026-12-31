import { expect, it } from 'vitest'
import type { ApiAugment, ApiCraftingSystemDetail } from '../../../lib/api'

import { legacyApiAnswer } from '../../../test/legacyApiAnswer'
import { apiFixture } from '../../../test/apiFixture'
import slaveLordsResponse from './fixtures/crafting-system-slave-lords-crafting.json'
import stoneResponse from './fixtures/crafting-system-stone-of-change.json'
import dampenedResponse from './fixtures/crafting-system-dampened.json'
import zhentarimResponse from './fixtures/crafting-system-zhentarim-attuned.json'
import tomeResponse from './fixtures/crafting-system-tome-of-untold-legends.json'
import weaponryResponse from './fixtures/crafting-system-weaponry-of-the-golden-age.json'
import alchemicalResponse from './fixtures/crafting-system-alchemical-crafting.json'
import runeArmResetResponse from './fixtures/crafting-system-rune-arm-reset.json'
import mikromSumResponse from './fixtures/crafting-system-mikrom-sum.json'
import fountainResponse from './fixtures/crafting-system-fountain-of-necrotic-might.json'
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
  mikromSumResponse,
  fountainResponse,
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
}): {
  kind: string
  slug: string
  name: string
  quantity: number
} => ({
  kind,
  slug,
  name,
  quantity,
})
it.each(systems)('maps every $name recipe with its complete cost in served order', (system) => {
  const recipes = toCraftingSystem(system as ApiCraftingSystemDetail).recipes
  expect(recipes).toEqual(
    system.recipes.map((recipe) => ({
      name: recipe.option,
      tier: recipe.tier,
      recipeGroup: recipe.recipe_group,
      systemName: null,
      outputs: [
        ...recipe.items.map(({ slug, name }) => ({ kind: 'item', slug, name })),
        ...recipe.augments.map(({ slug, name }) => ({ kind: 'augment', slug, name })),
        ...(recipe.set_options.length
          ? [
              {
                kind: 'setOption',
                item:
                  recipe.upgrades_items.length === 1
                    ? { slug: recipe.upgrades_items[0].slug, name: recipe.upgrades_items[0].name }
                    : null,
                choiceNames: [...new Set(recipe.set_options.map(({ name }) => name))],
                doesVaryByItem: recipe.set_options.some(({ name }) =>
                  recipe.set_options.some(
                    ({ set }) =>
                      !recipe.set_options.some(
                        (option) => option.set.slug === set.slug && option.name === name,
                      ),
                  ),
                ),
              },
            ]
          : []),
        ...recipe.grants_sockets.map((socket) => ({
          kind: 'socket',
          socket: {
            slotTypeSlug: socket.slug,
            label: socket.name,
            kind: socket.kind,
            craftingSystem: socket.crafting_system && {
              slug: socket.crafting_system.slug,
              name: socket.crafting_system.name,
            },
          },
        })),
        ...(recipe.yields_ingredient === null
          ? []
          : [{ kind: 'ingredient', name: recipe.yields_ingredient.name }]),
      ],
      costLines: recipe.cost.map(costLineFields),
      consumedOutputs: recipe.consumed_outputs,
    })),
  )
  expect(recipes.map((recipe) => recipe.costLines)).toEqual(
    system.recipes.map((recipe) => recipe.cost.map(costLineFields)),
  )
})
it('maps every captured augment entry to the same recipe contract without inferred outputs', () => {
  expect(toAugmentSummary(augment as ApiAugment).recipes).toEqual(
    augment.crafting.map((recipe) => ({
      name: recipe.option,
      tier: recipe.tier,
      recipeGroup: recipe.recipe_group,
      systemName: recipe.system.name,
      outputs: [],
      costLines: recipe.cost.map(costLineFields),
      consumedOutputs: recipe.consumed_outputs,
    })),
  )
})
it.each(['recipe_group', 'consumed_outputs', 'yields_ingredient'] as const)(
  'maps an omitted optional %s field as absent',
  (field) => {
    const system = structuredClone(systems[0])
    Reflect.deleteProperty(system.recipes[0], field)
    const recipe = toCraftingSystem(system as ApiCraftingSystemDetail).recipes[0]
    expect(recipe).toMatchObject({
      recipeGroup: field === 'recipe_group' ? null : systems[0].recipes[0].recipe_group,
      consumedOutputs: null,
    })
    expect(recipe.outputs).toEqual(
      systems[0].recipes[0].augments.map(({ slug, name }) => ({ kind: 'augment', slug, name })),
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
  ['upgrades_items', undefined],
  ['grants_sockets', 1],
  ['recipe_group', 1],
  ['consumed_outputs', '2'],
  ['yields_ingredient', 1],
] as const)('rejects a malformed recipe %s (%s)', (field, value) => {
  const system = structuredClone(systems[0])
  Object.assign(system.recipes[0], { [field]: value })
  expect(() => toCraftingSystem(system as ApiCraftingSystemDetail)).toThrow(
    `Invalid response for /v1/crafting-systems/${system.slug}: recipes[0].${field}`,
  )
})
for (const [collection, field] of [
  ['items', 'name'],
  ['augments', 'name'],
  ['set_options', 'set'],
  ['upgrades_items', 'name'],
  ['set_options', 'name'],
  ['grants_sockets', 'name'],
  ['grants_sockets', 'label'],
] as const) {
  it(`rejects a missing ${collection} ${field} instead of making an undefined label`, () => {
    const capture = systems.find((system) =>
      system.recipes.some((recipe) => recipe[collection].length > 0),
    )!
    const system = (
      field === 'label' ? legacyApiAnswer(capture) : structuredClone(capture)
    ) as ApiCraftingSystemDetail
    const recipeIndex = system.recipes.findIndex((recipe) => recipe[collection].length > 0)
    Reflect.deleteProperty(system.recipes[recipeIndex][collection][0], field)
    expect(() => toCraftingSystem(system)).toThrow(
      `Invalid response for /v1/crafting-systems/${system.slug}: recipes[${recipeIndex}].${collection}[0].${field}`,
    )
  })
}
