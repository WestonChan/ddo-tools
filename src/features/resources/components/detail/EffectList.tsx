import type { JSX, RefObject } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { DetailMore, DetailValueRow, LedgerTable, useHoverCard } from '../../../../components'
import { effectRowMatchKinds, type EffectRow } from './effectRows'
import { MatchLegend } from './MatchLegend'
import { EffectRowLabel } from './EffectRowLabel'
import { effectDamageText, isCalculatedEffectBonus } from './structuredRows'
import { EFFECT_LINE_COLUMNS, calculatedMarker } from './effectLineColumns'
import { effectRowHoverCard } from './effectRowHoverCard'
import { useSocketPicker } from './useSocketPicker'

function EffectLedger({
  entries,
  hasColumnHeaders = true,
  elementRef,
  onRowActivate = () => {},
}: {
  entries: readonly EffectRow[]
  hasColumnHeaders?: boolean
  elementRef?: RefObject<HTMLDivElement | null>
  onRowActivate?: (row: EffectRow) => void
}): JSX.Element {
  const queryClient = useQueryClient()
  return (
    <div className="resources-effect-ledger" ref={elementRef}>
      <LedgerTable
        columns={EFFECT_LINE_COLUMNS}
        rowCount={entries.length}
        rowAt={(index) => entries[index]}
        rowKey={(row) => row.key}
        rowKind={(row) =>
          row.headingKind === 'set' ? 'collapsibleHeading' : row.headingKind ? 'subheading' : 'row'
        }
        onRowActivate={onRowActivate}
        isVirtualized={false}
        isDense
        hasColumnHeaders={hasColumnHeaders}
        label="Enchantments"
        isHighlighted={(row) => effectRowMatchKinds(row).length > 0}
        hoverCard={(row) => effectRowHoverCard(row, queryClient)}
      />
    </div>
  )
}

function EffectMatchLegend({ entries }: { entries: readonly EffectRow[] }): JSX.Element {
  return <MatchLegend matches={entries.flatMap(effectRowMatchKinds)} />
}

export function EffectListFullView({ entries }: { entries: readonly EffectRow[] }): JSX.Element {
  const { ledgerRef, activateRow, picker } = useSocketPicker()
  return (
    <>
      <EffectMatchLegend entries={entries} />
      <EffectLedger entries={entries} elementRef={ledgerRef} onRowActivate={activateRow} />
      {picker}
    </>
  )
}

function EffectListBriefRows({ entries }: { entries: readonly EffectRow[] }): JSX.Element {
  return (
    <div className="resources-hover-rows">
      {entries.map((row) => (
        <EffectHoverRow key={row.key} row={row} />
      ))}
    </div>
  )
}

export function EffectListBriefView({ entries }: { entries: readonly EffectRow[] }): JSX.Element {
  const headingIndex = entries.findIndex((row) => row.headingKind !== null)
  const itemRows = headingIndex === -1 ? entries : entries.slice(0, headingIndex)
  const sectionRows = headingIndex === -1 ? [] : entries.slice(headingIndex)
  return (
    <>
      <EffectMatchLegend entries={entries} />
      {itemRows.length > 0 && (
        <DetailMore entries={itemRows} visibleCount={5} View={EffectListBriefRows} />
      )}
      {sectionRows.length > 0 && <EffectLedger entries={sectionRows} hasColumnHeaders={false} />}
    </>
  )
}

function EffectHoverRow({ row }: { row: EffectRow }): JSX.Element {
  const queryClient = useQueryClient()
  const anchor = useHoverCard({ ...effectRowHoverCard(row, queryClient)!, isRow: true })
  return (
    <div
      className={`resources-hover-effect-row focus-ring-row focus-ring-proxy${effectRowMatchKinds(row).length > 0 ? ' resources-hover-effect-row--highlighted' : ''}`}
      tabIndex={0}
      {...anchor}
    >
      <DetailValueRow
        label={<EffectRowLabel name={row.name} notes={row.notes} />}
        value={row.value || '—'}
        valueMarker={row.effect?.bonuses.some(isCalculatedEffectBonus) ? calculatedMarker() : null}
        type={row.type ?? '—'}
        className="hover-card-row"
      />
      {row.effect?.damage.map((damage, index) => (
        <span key={index} className="resources-effect-damage">
          {effectDamageText(damage)}
        </span>
      ))}
    </div>
  )
}
