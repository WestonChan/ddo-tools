import type { JSX, PointerEventHandler } from 'react'
import { LedgerRowCells, type FittedLedgerColumns } from '../../../../components'
import type { ChoiceLineRow, EffectRow } from './effectRows'

export function EffectLine({
  row,
  fittedColumns,
  onPointerMove,
}: {
  onPointerMove: PointerEventHandler<HTMLSpanElement>
  row: ChoiceLineRow
  fittedColumns: FittedLedgerColumns<EffectRow>
}): JSX.Element {
  return (
    <span className="resources-effect-line ledger-row--gutters" onPointerMove={onPointerMove}>
      <LedgerRowCells
        row={row}
        fittedColumns={fittedColumns}
        shouldFitColumns
        renderInline={(key, content) => <span data-effect-line-part={key}>{content}</span>}
      />
    </span>
  )
}
