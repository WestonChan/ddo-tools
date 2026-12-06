import { useContext, useRef, useState, useCallback, type JSX, type RefObject } from 'react'
import { useClearHoverCards } from '../../../../components'
import { SocketPicksContext } from '../../contexts/SocketPicksContext'
import type { EffectRow } from './effectRows'
import { SocketChoicesPicker } from './SocketChoicesPicker'

export function useSocketPicker(): {
  ledgerRef: RefObject<HTMLDivElement | null>
  activateRow: (row: EffectRow) => void
  picker: JSX.Element | null
} {
  const input = useContext(SocketPicksContext)
  const ledgerRef = useRef<HTMLDivElement>(null)
  const anchorRef = useRef<HTMLElement>(null)
  const [activeRow, setActiveRow] = useState<EffectRow | null>(null)
  const clearHoverCards = useClearHoverCards()
  const closePicker = useCallback(() => setActiveRow(null), [])
  function activateRow(row: EffectRow): void {
    if (!row.socket?.choiceAddress || input.kind !== 'preview') return
    anchorRef.current =
      ledgerRef.current?.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(row.key)}"]`) ??
      null
    if (!anchorRef.current) return
    clearHoverCards()
    setActiveRow(row)
  }
  return {
    ledgerRef,
    activateRow,
    picker:
      activeRow && input.kind === 'preview' ? (
        <SocketChoicesPicker
          key={activeRow.key}
          row={activeRow}
          input={input}
          anchorRef={anchorRef}
          onClose={closePicker}
        />
      ) : null,
  }
}
