import { countLabel } from './countLabel'
import type { JSX } from 'react'
import { SearchFilters, SearchText, FoldArrow, type LedgerColumn } from '../../../../components'
import type { EffectRow } from './effectRows'
import { EnchantmentName, EnchantmentType, EnchantmentValue, TierHeading } from './EnchantmentCells'

function effectType(row: EffectRow): JSX.Element {
  return (
    <SearchFilters values={row.filterValues}>
      <EnchantmentType type={row.type} hint={row.typeHint} />
    </SearchFilters>
  )
}

export function effectHeading(row: EffectRow, isExpanded?: boolean): JSX.Element {
  return (
    <SearchFilters values={row.filterValues}>
      {row.headingKind === 'set' ? (
        <span data-card-piece="set-heading" className="resources-set-heading">
          <span className="resources-set-name">
            <SearchText text={row.name} />
          </span>
          <span className="resources-set-eyebrow">
            <SearchText text="Set" />
          </span>
          <span className="resources-set-spacer" />
          <span data-card-piece="control-count" className="resources-set-toggle">
            <SearchText
              text={
                isExpanded
                  ? 'Hide'
                  : row.hasMatchingTier
                    ? 'Contains a match'
                    : countLabel(row.bonusCount ?? 0, 'bonus')
              }
            />
            <FoldArrow isExpanded={isExpanded ?? false} />
          </span>
        </span>
      ) : (
        <TierHeading
          name={row.name}
          craftingSystem={row.craftingSystem}
          onOpenItem={row.onOpenItem}
        />
      )}
    </SearchFilters>
  )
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
    render: (row, cell) => (
      <SearchFilters values={row.filterValues}>
        <EnchantmentName row={row} nameProps={cell?.nameProps} />
      </SearchFilters>
    ),
  },
  {
    key: 'type',
    label: 'Type',
    width: 120,
    minWidth: 120,
    compact: { minWidth: 90, width: 90 },
    stacked: { render: (row) => (row.type ? effectType(row) : null) },
    sortValue: (row) => (row.socketKey ? null : (row.type ?? '')),
    render: (row) => (row.socket ? null : effectType(row)),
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
      row.socket || row.choicePart === 'set' ? null : (
        <SearchFilters values={row.filterValues}>
          <EnchantmentValue value={row.value} effect={row.effect} />
        </SearchFilters>
      ),
  },
]
