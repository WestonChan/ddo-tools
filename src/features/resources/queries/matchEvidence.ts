import { assertApiResponseFields, type ApiMatchEvidence, type Slug } from '../../../lib/api'
import { toEntityReference, type EntityReference } from './entityReferences'

export interface MatchEvidence {
  effects: number[]
  sets: EntityReference[]
  setTiers: { setSlug: Slug; tier: number; effects: number[] }[]
}

export function toMatchEvidence(
  response: ApiMatchEvidence,
  path: string,
  prefix: string,
): MatchEvidence {
  assertApiResponseFields(
    response,
    path,
    { effects: 'array', sets: 'array', set_tiers: 'array' },
    prefix,
  )
  return {
    effects: response.effects,
    sets: response.sets.map((set, index) =>
      toEntityReference(set, path, `${prefix}sets[${index}].`),
    ),
    setTiers: response.set_tiers.map((tier, index) => {
      assertApiResponseFields(
        tier,
        path,
        { set_slug: 'string', tier: 'number', effects: 'array' },
        `${prefix}set_tiers[${index}].`,
      )
      return { setSlug: tier.set_slug, tier: tier.tier, effects: tier.effects }
    }),
  }
}
