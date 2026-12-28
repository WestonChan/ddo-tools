import type { ComponentProps, JSX } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  DETAIL_LINES,
  Fold,
  foldedCountLabel,
  LedgerTable,
  type LedgerRowDisclosure,
} from '../../../../components'
import { isChoiceLine, type EffectRow } from './effectRows'
import { EFFECT_LINE_COLUMNS, effectHeading } from './effectLineColumns'
import { nameHoverCard } from './referenceCards'
import { effectRowCard } from './effectRowCard'
import { useSocketPicker } from './useSocketPicker'
import { SlotMark } from './SlotMark'

function EffectLedger({
  entries,
  hasColumnHeaders = true,
  rowDisclosure = () => null,
  onFittedColumnsChange,
  insertedLine,
}: {
  entries: readonly EffectRow[]
  hasColumnHeaders?: boolean
  rowDisclosure?: (row: EffectRow) => LedgerRowDisclosure | null
  onFittedColumnsChange?: ComponentProps<typeof LedgerTable<EffectRow>>['onFittedColumnsChange']
  insertedLine?: ComponentProps<typeof LedgerTable>['insertedLine']
}): JSX.Element {
  const queryClient = useQueryClient()
  return (
    <LedgerTable
      columns={EFFECT_LINE_COLUMNS}
      rowCount={entries.length}
      rowAt={(index) => entries[index]}
      rowKey={(row) => row.key}
      rowKind={(row) =>
        row.headingKind === 'set' ? 'collapsibleHeading' : row.headingKind ? 'subheading' : 'row'
      }
      renderHeading={effectHeading}
      isNestedRow={isChoiceLine}
      rowDisclosure={rowDisclosure}
      gutters={{
        startPx: DETAIL_LINES.nameStartPx,
        endPx: DETAIL_LINES.endGutterPx,
        renderStart: (row) => <SlotMark row={row} />,
      }}
      shouldFitColumns
      onFittedColumnsChange={onFittedColumnsChange}
      isVirtualized={false}
      isDense
      hasColumnHeaders={hasColumnHeaders}
      label="Enchantments"
      hoverCard={(row) => {
        const card = effectRowCard(row)
        return card && nameHoverCard(queryClient, card)
      }}
      insertedLine={insertedLine}
    />
  )
}

export function EffectListFullView({ entries }: { entries: readonly EffectRow[] }): JSX.Element {
  const { ledgerRef, picker, ...ledgerProps } = useSocketPicker(entries)
  return (
    <>
      <div className="resources-effect-ledger" ref={ledgerRef}>
        <EffectLedger entries={entries} {...ledgerProps} />
      </div>
      {picker}
    </>
  )
}

const VISIBLE_ITEM_ROW_COUNT = 5

function FoldedItemEffects({ rows }: { rows: readonly EffectRow[] }): JSX.Element {
  const hidden = rows.slice(VISIBLE_ITEM_ROW_COUNT)
  const label = foldedCountLabel(hidden.length)
  return (
    <Fold
      className="resources-effect-ledger"
      closedLabel={hidden.some((row) => row.hasMatch) ? `${label}, Contains a match` : label}
    >
      {({ isExpanded, control }) => (
        <EffectLedger
          entries={isExpanded ? rows : rows.slice(0, VISIBLE_ITEM_ROW_COUNT)}
          hasColumnHeaders={false}
          insertedLine={
            control ? { afterRowCount: VISIBLE_ITEM_ROW_COUNT, content: control } : null
          }
        />
      )}
    </Fold>
  )
}

export function EffectListBriefView({ entries }: { entries: readonly EffectRow[] }): JSX.Element {
  const headingIndex = entries.findIndex((row) => row.headingKind !== null)
  const itemRows = headingIndex === -1 ? entries : entries.slice(0, headingIndex)
  const sectionRows = headingIndex === -1 ? [] : entries.slice(headingIndex)
  return (
    <>
      {itemRows.length > 0 && <FoldedItemEffects rows={itemRows} />}
      {sectionRows.length > 0 && (
        <div className="resources-effect-ledger">
          <EffectLedger entries={sectionRows} hasColumnHeaders={false} />
        </div>
      )}
    </>
  )
}
