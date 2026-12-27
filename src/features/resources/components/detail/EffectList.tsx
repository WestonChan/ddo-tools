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
import { MatchLegend, SEARCH_MATCH_LABEL } from './MatchLegend'
import { EFFECT_LINE_COLUMNS } from './effectLineColumns'
import { effectRowHoverCard } from './effectRowHoverCard'
import { useSocketPicker } from './useSocketPicker'
import { SlotMark } from './SlotMark'

function EffectLedger({
  entries,
  hasColumnHeaders = true,
  rowDisclosure = () => null,
  insertedLine,
}: {
  entries: readonly EffectRow[]
  hasColumnHeaders?: boolean
  rowDisclosure?: (row: EffectRow) => LedgerRowDisclosure | null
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
      isNestedRow={isChoiceLine}
      rowDisclosure={rowDisclosure}
      gutters={{
        startPx: DETAIL_LINES.nameStartPx,
        endPx: DETAIL_LINES.endGutterPx,
        renderStart: (row) => <SlotMark row={row} />,
      }}
      shouldFitColumns
      isVirtualized={false}
      isDense
      hasColumnHeaders={hasColumnHeaders}
      label="Enchantments"
      isHighlighted={(row) => row.matchKinds.length > 0}
      hoverCard={(row) => effectRowHoverCard(row, queryClient)}
      insertedLine={insertedLine}
    />
  )
}

function EffectMatchLegend({ entries }: { entries: readonly EffectRow[] }): JSX.Element {
  return <MatchLegend matches={entries.flatMap((row) => row.matchKinds)} />
}

export function EffectListFullView({ entries }: { entries: readonly EffectRow[] }): JSX.Element {
  const { ledgerRef, rowDisclosure, picker } = useSocketPicker(entries)
  return (
    <>
      <EffectMatchLegend entries={entries} />
      <div className="resources-effect-ledger" ref={ledgerRef}>
        <EffectLedger entries={entries} rowDisclosure={rowDisclosure} />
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
      closedLabel={
        hidden.some((row) => row.matchKinds.includes('search'))
          ? `${label}, ${SEARCH_MATCH_LABEL}`
          : label
      }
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
      <EffectMatchLegend entries={entries} />
      {itemRows.length > 0 && <FoldedItemEffects rows={itemRows} />}
      {sectionRows.length > 0 && (
        <div className="resources-effect-ledger">
          <EffectLedger entries={sectionRows} hasColumnHeaders={false} />
        </div>
      )}
    </>
  )
}
