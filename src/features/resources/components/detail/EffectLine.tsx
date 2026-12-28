import type { JSX } from 'react'
import { LedgerRowCells, type FittedLedgerColumns, type LedgerCell } from '../../../../components'
import type { ChoiceLineRow, EffectRow } from './effectRows'

export function EffectLine({
  row,
  fittedColumns,
  nameProps,
}: {
  nameProps?: LedgerCell['nameProps']
  row: ChoiceLineRow
  fittedColumns: FittedLedgerColumns<EffectRow>
}): JSX.Element {
  return (
    <span className="resources-effect-line ledger-row--gutters">
      <LedgerRowCells
        row={row}
        primaryCell={{ nameProps }}
        fittedColumns={fittedColumns}
        shouldFitColumns
        renderInline={(key, content) => <span data-effect-line-part={key}>{content}</span>}
      />
    </span>
  )
}
