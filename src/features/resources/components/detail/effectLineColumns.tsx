import type { CSSProperties, JSX } from 'react'
import { SearchText, FoldArrow, type LedgerCell, type LedgerColumn } from '../../../../components'
import type { EffectRow } from './effectRows'
import { DetailHintMark } from './DetailHintMark'
import { EffectRowLabel } from './EffectRowLabel'
import { effectDamageText, isCalculatedEffectBonus } from './structuredRows'

function emptyBonusCell(): JSX.Element {
  return <span className="resources-bonus-empty">—</span>
}

function calculatedMarker(): JSX.Element {
  return (
    <DetailHintMark
      className="resources-effect-calculated"
      aria-label="Calculated"
      text="Calculated stat bonus; hover the name for details"
    >
      ≈
    </DetailHintMark>
  )
}

function effectName(row: EffectRow, nameProps: LedgerCell['nameProps']): JSX.Element {
  const socket = row.socket
  const label = (
    <>
      <EffectRowLabel
        words={row.searchWords}
        name={row.name}
        notes={row.notes}
        nameProps={nameProps}
      />
      {!!row.matchingNames?.length && (
        <>
          : <SearchText text={row.matchingNames.join(', ')} words={row.searchWords} />
        </>
      )}
      {row.effect?.damage.map((damage, index) => (
        <span key={index} className="resources-effect-damage">
          <SearchText text={effectDamageText(damage)} words={row.searchWords} />
        </span>
      ))}
    </>
  )
  if (!socket) return <span className="resources-effect-name">{label}</span>
  return (
    <span
      className={`resources-effect-name resources-socket-name${socket.isEmpty ? ' resources-socket-name--empty' : ''}`}
    >
      <span
        className={`resources-effect-name__text${row.choicePart === 'name' ? ' resources-choice-heading' : ''}`}
      >
        {label}
        {socket.description && (
          <span className="resources-socket-description">
            <SearchText text={socket.description} words={row.searchWords} />
          </span>
        )}
      </span>
    </span>
  )
}

function effectType(row: EffectRow): JSX.Element | null {
  return row.type ? (
    <span className="resources-effect-type">
      <SearchText text={row.type} hint={row.typeHint} words={row.searchWords} />
    </span>
  ) : null
}

export const EFFECT_LINE_COLUMNS: LedgerColumn<EffectRow>[] = [
  {
    key: 'name',
    label: 'Enchantment',
    isFlexible: true,
    isPrimary: true,
    minWidth: 120,
    compact: { minWidth: 120 },
    stacked: { minWidth: 96 },
    sortValue: (row) => (row.socketKey ? null : row.name),
    render: (row, cell) =>
      row.headingKind === 'set' ? (
        <span className="resources-set-heading">
          <span className="resources-set-name">
            <SearchText text={row.name} words={row.searchWords} />
          </span>
          <span className="resources-set-eyebrow">Set</span>
          <span className="resources-set-spacer" />
          <span className="resources-set-toggle">
            {cell?.isExpanded
              ? 'Hide'
              : row.hasMatchingTier
                ? 'Contains a match'
                : `${row.bonusCount} ${row.bonusCount === 1 ? 'bonus' : 'bonuses'}`}
            <FoldArrow isExpanded={cell?.isExpanded ?? false} />
          </span>
        </span>
      ) : row.headingKind ? (
        <span className="resources-set-tier-heading">
          <SearchText text={row.name} words={row.searchWords} />
        </span>
      ) : (
        effectName(row, cell?.nameProps)
      ),
  },
  {
    key: 'type',
    label: 'Type',
    width: 120,
    minWidth: 120,
    compact: { minWidth: 90, width: 90 },
    stacked: { render: effectType },
    sortValue: (row) => (row.socketKey ? null : (row.type ?? '')),
    render: (row) => (row.headingKind || row.socket ? null : (effectType(row) ?? emptyBonusCell())),
  },
  {
    key: 'value',
    label: 'Value',
    defaultSortDirection: 'desc',
    width: 96,
    minWidth: 96,
    compact: { minWidth: 58, width: 58 },
    align: 'right',
    isMonospaced: true,
    sortValue: (row) =>
      row.socketKey
        ? null
        : (row.enhancement?.amount ?? row.effect?.value ?? Number.NEGATIVE_INFINITY),
    render: (row) =>
      row.headingKind || row.socket || row.choicePart === 'set' ? null : !row.value ? (
        emptyBonusCell()
      ) : (
        <span className="resources-effect-value num">
          <SearchText text={row.value} words={row.searchWords} />
          {row.effect?.bonuses.some(isCalculatedEffectBonus) && calculatedMarker()}
        </span>
      ),
  },
]

export const EFFECT_LINE_WIDTHS: CSSProperties = Object.fromEntries(
  EFFECT_LINE_COLUMNS.flatMap(({ key, width, compact }) =>
    width === undefined
      ? []
      : [
          [`--effect-${key}-width`, `${width}px`],
          [`--effect-${key}-compact-width`, `${compact?.width ?? width}px`],
        ],
  ),
)
