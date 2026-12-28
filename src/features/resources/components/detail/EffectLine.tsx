import type { JSX } from 'react'
import { LedgerRowCells, type FittedLedgerColumns } from '../../../../components'
import type { ChoiceLineRow, EffectRow } from './effectRows'

export function EffectLine({
  row,
  fittedColumns,
}: {
  row: ChoiceLineRow
  fittedColumns: FittedLedgerColumns<EffectRow>
}): JSX.Element {
  return (
    <span className="resources-effect-line ledger-row--gutters">
      <LedgerRowCells
        row={row}
        fittedColumns={fittedColumns}
        shouldFitColumns
        renderInline={(key, content) => <span data-effect-line-part={key}>{content}</span>}
      />
    </span>
  )
}
