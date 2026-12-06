import { expect, it } from 'vitest'
import type { ApiMatchEvidence } from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import response from './fixtures/items-match-slavelords-set.json'
import { mergedMatchEvidence, toMatchEvidence } from './matchEvidence'
import { toEntityReference } from './entityReferences'
import tierResponse from './fixtures/items-match-adversion-set-tier.json'
import sonic from './fixtures/options-vaults-blasting-chime-sonic.json'

const evidence = apiFixture(response.items[0].matched.crafting_slots[0].first.matched)

it('unions effects and whole set-tier identities without repeating shared evidence', () => {
  const sources = [
    evidence,
    apiFixture(tierResponse.items[0].matched),
    apiFixture(sonic.options[0].matched),
  ].map((match) => toMatchEvidence(match, '/test', ''))
  const combined = mergedMatchEvidence([...sources, ...sources])
  expect(combined.effects).toEqual(
    [...new Set(sources.flatMap((match) => match.effects))].sort((a, b) => a - b),
  )
  expect(combined.sets).toEqual([
    ...new Map(
      sources.flatMap((match) => match.sets.map((set) => [set.slug, set] as const)),
    ).values(),
  ])
  for (const source of sources)
    for (const tier of source.setTiers) {
      expect(
        combined.setTiers.filter(
          (match) => match.setSlug === tier.setSlug && match.tier === tier.tier,
        ),
      ).toHaveLength(1)
      expect(
        combined.setTiers.find(
          (match) => match.setSlug === tier.setSlug && match.tier === tier.tier,
        )?.effects,
      ).toEqual(expect.arrayContaining(tier.effects))
    }
})

it('maps the captured evidence without dropping a reference identity or display name', () => {
  expect(toMatchEvidence(evidence, '/v1/items', 'matched.')).toEqual({
    effects: evidence.effects,
    sets: evidence.sets.map(({ slug, name }) => ({ slug, name })),
    setTiers: evidence.set_tiers,
  })
})

it.each(['effects', 'sets', 'set_tiers'])('rejects evidence missing %s', (field) => {
  const broken = structuredClone(evidence)
  Reflect.deleteProperty(broken, field)
  expect(() => toMatchEvidence(broken as ApiMatchEvidence, '/v1/items', 'matched.')).toThrow(
    `matched.${field}`,
  )
})

it.each(['slug', 'name'])('rejects a reference missing %s', (field) => {
  const broken = structuredClone(evidence.sets[0])
  Reflect.deleteProperty(broken, field)
  expect(() => toEntityReference(broken, '/v1/items', 'matched.sets[0].')).toThrow(
    `matched.sets[0].${field}`,
  )
})
