import {
  API_RESPONSE_ERROR,
  ApiError,
  assertApiResponseFields,
  type ApiMatchEvidence,
  type Slug,
} from '../../../lib/api'
import { toEntityReference, type EntityReference } from './entityReferences'

export interface MatchEvidence {
  bonuses?: { value: string; effects: number[]; setTiers: MatchEvidence['setTiers'] }[]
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
    ...(evidence.some((match) => match.bonuses)
      ? { bonuses: evidence.flatMap((match) => match.bonuses ?? []) }
      : {}),
    setTiers: [...tiers.values()],
  }
}

function effectPositions(positions: number[], path: string, field: string): number[] {
  if (positions.some((position) => !Number.isSafeInteger(position) || position < 0))
    throw new ApiError(API_RESPONSE_ERROR, 0, `Invalid response for ${path}: ${field}`)
  return positions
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
    effects: effectPositions(response.effects, path, prefix + 'effects'),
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
      if (!Number.isSafeInteger(tier.tier) || tier.tier < 1)
        throw new ApiError(
          API_RESPONSE_ERROR,
          0,
          `Invalid response for ${path}: ${prefix}set_tiers[${index}].tier`,
        )
      return {
        setSlug: tier.set_slug,
        tier: tier.tier,
        effects: effectPositions(tier.effects, path, `${prefix}set_tiers[${index}].effects`),
      }
    }),
  }
}
