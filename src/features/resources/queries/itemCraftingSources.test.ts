import { expect, it } from 'vitest'
import type { ApiItemDetail } from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import pendantResponse from './fixtures/item-epic-adherents-pendant.json'
import redArmorResponse from './fixtures/item-epic-red-dragonscale-armor.json'
import shadowArmorResponse from './fixtures/item-flawless-shadow-dragonplate-armor.json'
import cutlassResponse from './fixtures/item-brigands-cutlass-level-16-pre-u39.json'
import goldenAgeResponse from './fixtures/item-bastard-sword-of-the-golden-age.json'
import { toItem } from './items'

const captures = [
  pendantResponse,
  redArmorResponse,
  shadowArmorResponse,
  cutlassResponse,
  goldenAgeResponse,
].map(apiFixture)

it.each(captures)('maps every crafting source recipe and reason on $name', (capture) => {
  const sources = toItem(capture as ApiItemDetail).sourcesBeyondQuests.filter(
    (source) => source.kind === 'craftingSystem',
  )
  const captured = capture.sources.filter((source) => source.kind === 'crafting_system')
  expect(sources).toHaveLength(captured.length)
  for (const source of captured) {
    const mapped = sources.find((mapped) => mapped.slug === source.slug)!
    expect(mapped).toMatchObject({
      noRecipeReason: source.no_recipe_reason,
      recipes: source.recipes.map((recipe) => ({
        name: recipe.option,
        tier: recipe.tier,
        step: recipe.step,
        systemName: recipe.system,
        outputs: [],
        consumedOutputs: recipe.consumed_outputs,
        ownCostLines: recipe.cost
          .filter((line) => !line.from_step)
          .map(({ kind, slug, name, quantity }) => ({ kind, slug, name, quantity })),
        stepCostLines: recipe.cost
          .filter((line) => line.from_step)
          .map(({ kind, slug, name, quantity }) => ({ kind, slug, name, quantity })),
      })),
    })
  }
})

it.each([
  ['kind', undefined],
  ['name', undefined],
  ['slug', null],
  ['is_rare', 'false'],
  ['wiki_url', 1],
  ['recipes', undefined],
  ['recipes', null],
  ['no_recipe_reason', undefined],
  ['no_recipe_reason', 1],
] as const)('rejects an invalid crafting source %s (%s)', (field, value) => {
  const item = apiFixture(structuredClone(pendantResponse))
  Object.assign(item.sources[0], { [field]: value })
  expect(() => toItem(item as ApiItemDetail)).toThrow(
    `Invalid response for /v1/items/${item.slug}: sources[0].${field}`,
  )
})
