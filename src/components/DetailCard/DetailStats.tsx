import { SearchText } from '../SearchText'
import { searchRanges } from '../../lib/searchWords'
import type { JSX } from 'react'
import { Fold } from '../Fold'
import './DetailCard.css'

export interface DetailStat {
  label: string
  displayLabel?: string
  value: string | number
  isNumeric: boolean
  hint?: string
}

export function DetailStats({
  words = [],
  primaryStats,
  extraStats,
  damageReductionBypasses = [],
}: {
  words?: readonly string[]
  primaryStats: DetailStat[]
  extraStats: DetailStat[]
  damageReductionBypasses?: string[]
}): JSX.Element | null {
  const hasExtraMatch = extraStats.some(
    (stat) => searchRanges(`${stat.label} ${stat.value}`, words).length > 0,
  )
  const bypasses = damageReductionBypasses.map((bypass) => bypass.trim()).filter(Boolean)
  if (primaryStats.length === 0 && extraStats.length === 0 && bypasses.length === 0) return null

  return (
    <Fold
      className="detail-stats"
      closedLabel={
        hasExtraMatch
          ? 'More details, Matches your search'
          : extraStats.length > 0
            ? 'More details'
            : null
      }
      first={
        <>
          <DetailFactGrid words={words} stats={primaryStats} />
          {bypasses.length > 0 && (
            <div className="detail-dr-bypass">
              <span className="detail-dr-bypass__label">
                <SearchText text="DR bypass" words={words} />
              </span>
              <span className="detail-dr-bypass__value">
                <SearchText text={bypasses.join(', ')} words={words} />
              </span>
            </div>
          )}
        </>
      }
      rest={<DetailExtras words={words} stats={extraStats} />}
    />
  )
}

function DetailFactGrid({
  stats,
  words,
}: {
  stats: DetailStat[]
  words: readonly string[]
}): JSX.Element | null {
  if (stats.length === 0) return null

  return (
    <div className="detail-fact-grid">
      {stats.map((stat, index) => (
        <div className="detail-fact-grid__cell" key={`${stat.label}-${index}`}>
          <span
            className="detail-fact-grid__label"
            title={stat.displayLabel ? stat.label : undefined}
          >
            <SearchText
              text={stat.displayLabel ?? stat.label}
              hint={stat.displayLabel ? stat.label : undefined}
              words={words}
            />
          </span>
          <span
            className={`detail-fact-grid__value${stat.isNumeric ? ' num' : ''}`}
            title={stat.hint}
          >
            <SearchText text={String(stat.value)} words={words} hint={stat.hint} />
          </span>
        </div>
      ))}
    </div>
  )
}

function DetailExtras({
  stats,
  words,
}: {
  stats: DetailStat[]
  words: readonly string[]
}): JSX.Element | null {
  if (stats.length === 0) return null

  return (
    <div className="detail-extras">
      {stats.map((stat, index) => (
        <div className="detail-extras__entry" key={`${stat.label}-${index}`}>
          <span
            className="detail-extras__label"
            title={stat.displayLabel && stat.displayLabel !== stat.label ? stat.label : undefined}
          >
            <SearchText
              text={stat.displayLabel ?? stat.label}
              words={words}
              hint={stat.displayLabel ? stat.label : undefined}
            />
          </span>
          <span className={`detail-extras__value${stat.isNumeric ? ' num' : ''}`}>
            <SearchText text={String(stat.value)} words={words} hint={stat.hint} />
          </span>
        </div>
      ))}
    </div>
  )
}
