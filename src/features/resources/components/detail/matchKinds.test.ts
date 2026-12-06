import { expect, it } from 'vitest'
import type { ApiMatchEvidence } from '../../../../lib/api'
import { apiFixture } from '../../../../test/apiFixture'
import { toMatchEvidence } from '../../queries/matchEvidence'
import effectMatches from '../../queries/fixtures/augments-picker-blue-strength.json'
import setMatches from '../../queries/fixtures/augments-slavelords-endurance.json'
import tierMatches from '../../queries/fixtures/augments-slavelords-constitution.json'
import { matchEvidenceKinds } from './matchKinds'

it.each([
  [false, false, false, []],
  [true, false, false, ['bonus']],
  [false, true, false, ['set']],
  [false, false, true, ['bonus']],
  [true, true, false, ['bonus', 'set']],
  [true, false, true, ['bonus']],
  [false, true, true, ['bonus', 'set']],
  [true, true, true, ['bonus', 'set']],
] as const)(
  'keeps effects=%s sets=%s tiers=%s evidence',
  (hasEffects, hasSets, hasTiers, expected) => {
    const evidence = toMatchEvidence(
      apiFixture({
        effects: hasEffects ? effectMatches.augments[0].matched.effects : [],
        sets: hasSets ? setMatches.augments[0].matched.sets : [],
        set_tiers: hasTiers ? tierMatches.augments[0].matched.set_tiers : [],
      }) as ApiMatchEvidence,
      '/augments',
      'matched.',
    )
    expect(matchEvidenceKinds(evidence)).toEqual(expected)
  },
)

it('has no match kinds without evidence', () => {
  expect(matchEvidenceKinds(null)).toEqual([])
})
