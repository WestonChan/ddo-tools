import type { MatchEvidence } from '../../queries/matchEvidence'
import type { MatchKind } from './MatchLegend'

export function matchEvidenceKinds(evidence: MatchEvidence | null): MatchKind[] {
  if (!evidence) return []
  return [
    ...(evidence.effects.length || evidence.setTiers.length ? ['bonus' as const] : []),
    ...(evidence.sets.length ? ['set' as const] : []),
  ]
}
