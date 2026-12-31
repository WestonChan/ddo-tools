import { expect, it } from 'vitest'
import type { ApiItemDetail, ApiAugment } from '../../../../lib/api'
import { apiFixture } from '../../../../test/apiFixture'
import { createCostLine } from '../../../../lib/costLine'
import shadowArmorResponse from '../../queries/fixtures/item-flawless-shadow-dragonplate-armor.json'
import { toItem, toAugmentSummary } from '../../queries/items'
import { recipeAlternatives, recipeDifferences } from './recipeAlternatives'
import ritualTable from '../../queries/fixtures/augments-page-ritual-table.json'
import tierOne from '../../queries/fixtures/augments-legendary-greensteel-tier-one.json'
import type { Recipe } from '../../queries/recipes'
import { gallerySlug } from '../../dev/galleryItems'
const item = toItem(apiFixture(shadowArmorResponse) as ApiItemDetail)
const source = item.sourcesBeyondQuests.find((source) => source.kind === 'craftingSystem')!
it('groups all captured Dragonplate recipes under their identical cost without losing a recipe', () => {
  expect(source.recipes.length).toBeGreaterThan(1)
  expect(recipeAlternatives(source.recipes).map((group) => group.recipes)).toEqual([source.recipes])
})
it('ignores served line order and display names when comparing the same cost identities', () => {
  const first = source.recipes[0]
  const renamed = {
    ...first,
    costLines: [...first.costLines]
      .reverse()
      .map((line) => createCostLine(line.kind, line.slug, `${line.name} renamed`, line.quantity)),
  }
  expect(recipeAlternatives([first, renamed]).map((group) => group.recipes)).toEqual([
    [first, renamed],
  ])
})
it.each(['kind', 'slug', 'quantity', 'consumedOutputs', 'systemName'] as const)(
  'keeps a different %s as a separate alternative',
  (field) => {
    const first = source.recipes[0]
    const [line, other] = first.costLines
    const changed = {
      ...first,
      systemName: field === 'systemName' ? 'Another system' : first.systemName,
      consumedOutputs: field === 'consumedOutputs' ? 2 : first.consumedOutputs,
      costLines: [
        createCostLine(
          field === 'kind' ? 'item' : line.kind,
          field === 'slug' ? other.slug : line.slug,
          field === 'kind' || field === 'slug' ? `Another ${line.name}` : line.name,
          field === 'quantity' ? line.quantity + 1 : line.quantity,
        ),
        ...first.costLines.slice(1),
      ],
    }
    expect(recipeAlternatives([first, changed]).map((group) => group.recipes)).toEqual([
      [first],
      [changed],
    ])
    expect(new Set(recipeDifferences(recipeAlternatives([first, changed]))).size).toBe(2)
  },
)
it('has no alternatives when no recipe is served', () => {
  expect(recipeAlternatives([])).toEqual([])
})

it('treats zero and absent consumed outputs as the same lack of a line', () => {
  const recipe = source.recipes[0]
  const zero = { ...recipe, consumedOutputs: 0 }
  expect(recipeAlternatives([recipe, zero]).map((group) => group.recipes)).toEqual([[recipe, zero]])
})

function recipeCosting(
  cost: Record<string, number>,
  {
    place = 'Forge',
    consumedOutputs = null,
  }: { place?: string; consumedOutputs?: number | null } = {},
): Recipe {
  return {
    ...source.recipes[0],
    systemName: place,
    consumedOutputs,
    costLines: Object.entries(cost).map(([name, quantity]) =>
      createCostLine('ingredient', gallerySlug(name.toLowerCase()), name, quantity),
    ),
  }
}

function differencesOf(...recipes: Recipe[]): string[][] {
  return recipeDifferences(recipeAlternatives(recipes))
}

it('says which focus each captured recipe of one augment uses', () => {
  const captured = tierOne.augments.find((augment) => augment.crafting.length === 6)!
  const focuses = captured.crafting.map(
    (recipe, position) =>
      recipe.cost.find((line) =>
        captured.crafting.every(
          (other, otherPosition) =>
            otherPosition === position ||
            other.cost.every((candidate) => candidate.slug !== line.slug),
        ),
      )!.name,
  )
  expect(new Set(focuses).size).toBe(6)
  expect(differencesOf(...toAugmentSummary(apiFixture(captured) as ApiAugment).recipes)).toEqual(
    focuses.map((focus) => [`uses ${focus}`]),
  )
})

it('names the place first when a captured augment is made in two places', () => {
  const [captured] = ritualTable.augments
  const places = captured.crafting.map((recipe) => recipe.system.name)
  expect(new Set(places).size).toBe(2)
  expect(differencesOf(...toAugmentSummary(apiFixture(captured) as ApiAugment).recipes)).toEqual(
    captured.crafting.map((recipe) => [
      recipe.system.name,
      `uses ${recipe.cost.map((line) => line.name).join(', ')}`,
    ]),
  )
})

it('names the place before the whole cost when only the place differs', () => {
  expect(
    differencesOf(
      recipeCosting({ Dust: 5 }, { place: 'Altar' }),
      recipeCosting({ Dust: 5 }, { place: 'Table' }),
    ),
  ).toEqual([
    ['Altar', 'uses 5 × Dust'],
    ['Table', 'uses 5 × Dust'],
  ])
})

it.each([
  {
    difference: 'several ingredients',
    recipes: [recipeCosting({ A: 1, B: 1, C: 1, D: 1 }), recipeCosting({ D: 1, E: 1, F: 1 })],
    rows: [['uses A, B and C'], ['uses E and F']],
  },
  {
    difference: 'a quantity only',
    recipes: [recipeCosting({ Iron: 90, Coal: 5 }), recipeCosting({ Iron: 90, Coal: 4 })],
    rows: [['uses 90 × Iron and 5 × Coal'], ['uses 90 × Iron and 4 × Coal']],
  },
  {
    difference: 'an extra ingredient in one recipe',
    recipes: [recipeCosting({ Iron: 90, Coal: 5 }), recipeCosting({ Iron: 90, Coal: 5, Oak: 1 })],
    rows: [['uses 90 × Iron and 5 × Coal'], ['uses Oak']],
  },
  {
    difference: 'the items it consumes',
    recipes: [recipeCosting({ Iron: 90 }), recipeCosting({ Iron: 90 }, { consumedOutputs: 2 })],
    rows: [['uses 90 × Iron'], ['uses 90 × Iron and 2 × items this system makes']],
  },
  {
    difference: 'having no cost',
    recipes: [recipeCosting({ Iron: 90 }), recipeCosting({})],
    rows: [['uses Iron'], ['no cost listed']],
  },
])('tells recipes apart by $difference', ({ recipes, rows }) => {
  expect(differencesOf(...recipes)).toEqual(rows)
  expect(new Set(rows.flat()).size).toBe(rows.length)
})

it('finds the differing ingredient wherever it is listed', () => {
  const recipes = [recipeCosting({ Iron: 90, Oak: 1 }), recipeCosting({ Coal: 2, Iron: 90 })]
  const reordered = recipes.map((recipe) => ({
    ...recipe,
    costLines: [...recipe.costLines].reverse(),
  }))
  expect(differencesOf(...recipes)).toEqual([['uses Oak'], ['uses Coal']])
  expect(differencesOf(...reordered)).toEqual(differencesOf(...recipes))
})
