import { expect, it } from 'vitest'
import type { ApiMatchEvidence } from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import response from './fixtures/items-match-slavelords-set.json'
import { toMatchEvidence } from './matchEvidence'
import { toEntityReference } from './entityReferences'

const evidence = apiFixture(response.items[0].matched.crafting_slots[0].first.matched)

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
