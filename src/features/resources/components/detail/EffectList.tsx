import type { JSX } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp } from 'lucide-react'
import {
  DetailMore,
  AugmentSlotDisplay,
  DetailValueRow,
  LedgerTable,
  useHoverCard,
  type LedgerColumn,
} from '../../../../components'
import type { EffectRow } from './effectRows'
import { augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import { EffectRowLabel } from './EffectRowLabel'
import { effectDamageText, isCalculatedEffectBonus } from './structuredRows'
import { effectRowHoverCard } from './effectRowHoverCard'

function EmptyBonusCell(): JSX.Element {
  return <span className="resources-bonus-empty">—</span>
}

function CalculatedMarker(): JSX.Element {
  return (
    <span
      className="resources-effect-calculated"
      aria-label="Calculated"
      data-tip="Calculated stat bonus; hover the line for details"
    >
      ≈
    </span>
  )
}

function EffectName({ row }: { row: EffectRow }): JSX.Element {
  const socket = row.socket
  const label = (
    <>
      <EffectRowLabel name={row.name} notes={row.notes} />
      {row.effect?.damage.map((damage, index) => (
        <span key={index} className="resources-effect-damage">
          {effectDamageText(damage)}
        </span>
      ))}
    </>
  )
  if (!socket) return <span className="resources-effect-name">{label}</span>
  return (
    <span
      className={`resources-effect-name resources-socket-name${socket.isEmpty ? ' resources-socket-name--empty' : ''}`}
    >
      {augmentSlotSymbol(socket.definition.family, socket.definition.label) && (
        <AugmentSlotDisplay
          family={socket.definition.family}
          label={socket.definition.label}
          name={socket.displayName}
        />
      )}
      <span className="resources-effect-name__text">
        {label}
        {socket.description && (
          <span className="resources-socket-description">{socket.description}</span>
        )}
      </span>
    </span>
  )
}

const COLUMNS: LedgerColumn<EffectRow>[] = [
  {
    key: 'name',
    label: 'Enchantment',
    isFlexible: true,
    isPrimary: true,
    minWidth: 120,
    sortValue: (row) => (row.socketKey ? null : row.name),
    render: (row, heading) =>
      row.headingKind === 'set' ? (
        <span className="resources-set-heading">
          <span className="resources-set-name">{row.name}</span>
          <span className="resources-set-eyebrow">Set</span>
          <span className="resources-set-spacer" />
          <span className="resources-set-toggle">
            {heading?.isExpanded
              ? 'Hide'
              : `${row.bonusCount} ${row.bonusCount === 1 ? 'bonus' : 'bonuses'}`}
            {heading?.isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </span>
        </span>
      ) : row.headingKind ? (
        <span className="resources-set-tier-heading">{row.name}</span>
      ) : (
        <EffectName row={row} />
      ),
  },
  {
    key: 'type',
    label: 'Type',
    width: 120,
    minWidth: 120,
    sortValue: (row) => (row.socketKey ? null : (row.type ?? '')),
    render: (row) =>
      row.headingKind || (row.socket && !row.effect && !row.type) ? null : row.type ? (
        <span className="resources-effect-type">{row.type}</span>
      ) : (
        <EmptyBonusCell />
      ),
  },
  {
    key: 'value',
    label: 'Value',
    defaultSortDirection: 'desc',
    width: 96,
    minWidth: 96,
    align: 'right',
    isMonospaced: true,
    sortValue: (row) =>
      row.socketKey
        ? null
        : (row.enhancement?.amount ?? row.effect?.value ?? Number.NEGATIVE_INFINITY),
    render: (row) =>
      row.headingKind || (row.socket && !row.effect && !row.type) ? null : !row.value ? (
        <EmptyBonusCell />
      ) : (
        <span className="resources-effect-value num">
          {row.value}
          {row.effect?.bonuses.some(isCalculatedEffectBonus) && <CalculatedMarker />}
        </span>
      ),
  },
]

function EffectLedger({
  entries,
  hasColumnHeaders = true,
}: {
  entries: readonly EffectRow[]
  hasColumnHeaders?: boolean
}): JSX.Element {
  const queryClient = useQueryClient()
  return (
    <div className="resources-effect-ledger">
      <LedgerTable
        columns={COLUMNS}
        rowCount={entries.length}
        rowAt={(index) => entries[index]}
        rowKey={(row) => row.key}
        rowKind={(row) =>
          row.headingKind === 'set' ? 'collapsibleHeading' : row.headingKind ? 'subheading' : 'row'
        }
        onRowActivate={() => {}}
        isVirtualized={false}
        isDense
        hasColumnHeaders={hasColumnHeaders}
        label="Enchantments"
        isHighlighted={(row) => row.isMatch}
        hoverCard={(row) => effectRowHoverCard(row, queryClient)}
      />
    </div>
  )
}

function EffectMatchLegend({ entries }: { entries: readonly EffectRow[] }): JSX.Element {
  return (
    <>
      {entries.some((row) => row.hasBonusFilter) && (
        <div className="resources-effect-legend">
          <span />
          Matches your Bonuses filter
        </div>
      )}
      {entries.some((row) => row.socket?.isEmpty && row.isMatch) && (
        <div className="resources-effect-legend">
          <span />
          Can take a match
        </div>
      )}
    </>
  )
}

export function EffectListFullView({ entries }: { entries: readonly EffectRow[] }): JSX.Element {
  return (
    <>
      <EffectMatchLegend entries={entries} />
      <EffectLedger entries={entries} />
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
      className={`resources-hover-effect-row focus-ring-row focus-ring-proxy${row.isMatch ? ' resources-hover-effect-row--highlighted' : ''}`}
      tabIndex={0}
      {...anchor}
    >
      <DetailValueRow
        label={<EffectRowLabel name={row.name} notes={row.notes} />}
        value={row.value || '—'}
        valueMarker={
          row.effect?.bonuses.some(isCalculatedEffectBonus) ? <CalculatedMarker /> : null
        }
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
