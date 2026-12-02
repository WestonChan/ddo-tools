import { expect, it } from 'vitest'
import type { ApiItemDetail } from '../../../../lib/api'
import { apiFixture } from '../../../../test/apiFixture'
import { createCostLine } from '../../../../lib/costLine'
import shadowArmorResponse from '../../queries/fixtures/item-flawless-shadow-dragonplate-armor.json'
import { toItem } from '../../queries/items'
import { sourceRecipeAlternatives } from './sourceRecipeAlternatives'

const item = toItem(apiFixture(shadowArmorResponse) as ApiItemDetail)
const source = item.sourcesBeyondQuests.find((source) => source.kind === 'craftingSystem')!

it('groups all captured Dragonplate recipes under their identical cost without losing a recipe', () => {
  expect(source.recipes.length).toBeGreaterThan(1)
  expect(sourceRecipeAlternatives(source)).toEqual([source.recipes])
})

it('ignores served line order and display names when comparing the same cost identities', () => {
  const first = source.recipes[0]
  const renamed = {
    ...first,
    stepCostLines: [...first.stepCostLines]
      .reverse()
      .map((line) => createCostLine(line.kind, line.slug, `${line.name} renamed`, line.quantity)),
  }
  expect(sourceRecipeAlternatives({ ...source, recipes: [first, renamed] })).toEqual([
    [first, renamed],
  ])
})

it.each(['kind', 'slug', 'quantity', 'consumedOutputs'] as const)(
  'keeps a different %s as a separate alternative',
  (field) => {
    const first = source.recipes[0]
    const [line, other] = first.stepCostLines
    const changed = {
      ...first,
      consumedOutputs: field === 'consumedOutputs' ? 2 : first.consumedOutputs,
      stepCostLines: [
        createCostLine(
          field === 'kind' ? 'item' : line.kind,
          field === 'slug' ? other.slug : line.slug,
          line.name,
          field === 'quantity' ? line.quantity + 1 : line.quantity,
        ),
        ...first.stepCostLines.slice(1),
      ],
    }
    expect(sourceRecipeAlternatives({ ...source, recipes: [first, changed] })).toEqual([
      [first],
      [changed],
    ])
  },
)

it('has no alternatives when no recipe is served', () => {
  expect(sourceRecipeAlternatives({ ...source, recipes: [] })).toEqual([])
})

it('treats zero and absent consumed outputs as the same lack of a line', () => {
  const recipe = source.recipes[0]
  const zero = { ...recipe, consumedOutputs: 0 }
  expect(sourceRecipeAlternatives({ ...source, recipes: [recipe, zero] })).toEqual([[recipe, zero]])
})
