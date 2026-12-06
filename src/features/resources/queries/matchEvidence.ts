import { assertApiResponseFields, type ApiMatchEvidence, type Slug } from '../../../lib/api'
import { toEntityReference, type EntityReference } from './entityReferences'

export interface MatchEvidence {
  effects: number[]
  sets: EntityReference[]
  setTiers: { setSlug: Slug; tier: number; effects: number[] }[]
}

export function mergedMatchEvidence(evidence: readonly MatchEvidence[]): MatchEvidence {
  const sets = new Map(
    evidence.flatMap((match) => match.sets.map((set) => [set.slug, set] as const)),
  )
  const tiers = new Map<string, MatchEvidence['setTiers'][number]>()
  for (const tier of evidence.flatMap((match) => match.setTiers)) {
    const key = JSON.stringify([tier.setSlug, tier.tier])
    tiers.set(key, {
      ...tier,
      effects: [...new Set([...(tiers.get(key)?.effects ?? []), ...tier.effects])].sort(
        (a, b) => a - b,
      ),
    })
  }
  return {
    effects: [...new Set(evidence.flatMap((match) => match.effects))].sort((a, b) => a - b),
    sets: [...sets.values()],
    setTiers: [...tiers.values()],
  }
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
