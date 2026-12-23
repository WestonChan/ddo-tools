import type { JSX, ReactNode } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { AugmentSlotDisplay, type LedgerColumn } from '../../../../components'
import type { EffectRow } from './effectRows'
import { augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import { EffectRowLabel } from './EffectRowLabel'
import { effectDamageText, isCalculatedEffectBonus } from './structuredRows'

function emptyBonusCell(): JSX.Element {
  return <span className="resources-bonus-empty">—</span>
}

export function calculatedMarker(): JSX.Element {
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

function effectName({ row }: { row: EffectRow }): JSX.Element {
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
      {augmentSlotSymbol(
        socket.definition.kind === 'augment_socket' ? 'standard' : 'crafting',
        socket.definition.label,
      ) && (
        <AugmentSlotDisplay
          family={socket.definition.kind === 'augment_socket' ? 'standard' : 'crafting'}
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

const COMPACT_EFFECT_BREAKPOINT_PX = 480

export const EFFECT_LINE_COLUMNS: LedgerColumn<EffectRow>[] = [
  {
    key: 'name',
    label: 'Enchantment',
    isFlexible: true,
    isPrimary: true,
    minWidth: 120,
    compact: { belowPx: COMPACT_EFFECT_BREAKPOINT_PX, minWidth: 80 },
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
        effectName({ row })
      ),
  },
  {
    key: 'type',
    label: 'Type',
    width: 120,
    minWidth: 120,
    compact: { belowPx: COMPACT_EFFECT_BREAKPOINT_PX, minWidth: 85, width: 85 },
    sortValue: (row) => (row.socketKey ? null : (row.type ?? '')),
    render: (row) =>
      row.headingKind || (row.socket && !row.effect && !row.type) ? null : row.type ? (
        <span className="resources-effect-type">{row.type}</span>
      ) : (
        emptyBonusCell()
      ),
  },
  {
    key: 'value',
    label: 'Value',
    defaultSortDirection: 'desc',
    width: 96,
    minWidth: 96,
    compact: { belowPx: COMPACT_EFFECT_BREAKPOINT_PX, minWidth: 56.5, width: 56.5 },
    align: 'right',
    isMonospaced: true,
    sortValue: (row) =>
      row.socketKey
        ? null
        : (row.enhancement?.amount ?? row.effect?.value ?? Number.NEGATIVE_INFINITY),
    render: (row) =>
      row.headingKind || (row.socket && !row.effect && !row.type) ? null : !row.value ? (
        emptyBonusCell()
      ) : (
        <span className="resources-effect-value num">
          {row.value}
          {row.effect?.bonuses.some(isCalculatedEffectBonus) && calculatedMarker()}
        </span>
      ),
  },
]

export function effectLineCell(row: EffectRow, part: 'name' | 'type' | 'value'): ReactNode {
  return EFFECT_LINE_COLUMNS.find((column) => column.key === part)!.render(row)
}
