import { expect, it } from 'vitest'
import type { ApiItemDetail, ApiAugment } from '../../../../lib/api'
import { apiFixture } from '../../../../test/apiFixture'
import { createCostLine } from '../../../../lib/costLine'
import shadowArmorResponse from '../../queries/fixtures/item-flawless-shadow-dragonplate-armor.json'
import { toItem, toAugmentSummary } from '../../queries/items'
import { recipeAlternatives } from './recipeAlternatives'
import charisma from '../../queries/fixtures/augments-page-greensteel-charisma.json'
const item = toItem(apiFixture(shadowArmorResponse) as ApiItemDetail)
const source = item.sourcesBeyondQuests.find((source) => source.kind === 'craftingSystem')!
it('names the two captured alternatives by their different focuses', () => {
  const recipes = toAugmentSummary(apiFixture(charisma.augments[0]) as ApiAugment).recipes
  const alternatives = recipeAlternatives(recipes)
  expect(alternatives.map((alternative) => Reflect.get(alternative, 'label'))).toEqual(
    charisma.augments[0].crafting.map((recipe, position, all) =>
      recipe.cost
        .filter((line) =>
          all.every(
            (other, otherPosition) =>
              otherPosition === position ||
              other.cost.every(
                (candidate) => candidate.kind !== line.kind || candidate.slug !== line.slug,
              ),
          ),
        )
        .map((line) => line.name)
        .join(' · '),
    ),
  )
})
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
          line.name,
          field === 'quantity' ? line.quantity + 1 : line.quantity,
        ),
        ...first.costLines.slice(1),
      ],
    }
    expect(recipeAlternatives([first, changed]).map((group) => group.recipes)).toEqual([
      [first],
      [changed],
    ])
    expect(new Set(recipeAlternatives([first, changed]).map((group) => group.label)).size).toBe(2)
  },
)
it('has no alternatives when no recipe is served', () => {
  expect(recipeAlternatives([])).toEqual([])
})

it('leaves the crafting place out of the recipe label', () => {
  const recipe = source.recipes[0]
  expect(
    recipeAlternatives([recipe, { ...recipe, systemName: 'Another forge' }]).map(
      (alternative) => alternative.label,
    ),
  ).toEqual(['Recipe 1', 'Recipe 2'])
})
it('treats zero and absent consumed outputs as the same lack of a line', () => {
  const recipe = source.recipes[0]
  const zero = { ...recipe, consumedOutputs: 0 }
  expect(recipeAlternatives([recipe, zero]).map((group) => group.recipes)).toEqual([[recipe, zero]])
})
