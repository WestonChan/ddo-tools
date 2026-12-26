import type { JSX } from 'react'
import type { ChoiceLineRow } from './effectRows'
import { EFFECT_LINE_COLUMNS, EFFECT_LINE_WIDTHS } from './effectLineColumns'

export function EffectLine({ row }: { row: ChoiceLineRow }): JSX.Element {
  return (
    <span className="resources-effect-line" style={EFFECT_LINE_WIDTHS}>
      {EFFECT_LINE_COLUMNS.map((column) => (
        <span data-effect-line-part={column.key} key={column.key}>
          {column.render(row)}
        </span>
      ))}
    </span>
  )
}
