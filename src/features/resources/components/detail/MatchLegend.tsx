import type { JSX } from 'react'

const MATCH_LABELS = {
  bonus: 'Matches your Bonuses filter',
  set: 'Matches your Set filter',
  available: 'Can take a match',
} as const

export type MatchKind = keyof typeof MATCH_LABELS

export function MatchLegend({ matches }: { matches: readonly (MatchKind | null)[] }): JSX.Element {
  return (
    <>
      {(Object.keys(MATCH_LABELS) as MatchKind[])
        .filter((kind) => matches.includes(kind))
        .map((kind) => (
          <div className="resources-effect-legend" key={kind}>
            <span />
            {MATCH_LABELS[kind]}
          </div>
        ))}
    </>
  )
}
