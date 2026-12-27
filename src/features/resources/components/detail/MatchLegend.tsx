import type { JSX } from 'react'

export const SEARCH_MATCH_LABEL = 'Matches your search'
const MATCH_LABELS = {
  search: SEARCH_MATCH_LABEL,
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
