import { useContext, useRef, useState, useCallback, type JSX, type RefObject } from 'react'
import {
  useClearHoverCards,
  type FittedLedgerColumns,
  type LedgerRowDisclosure,
} from '../../../../components'
import { SocketPicksContext } from '../../contexts/SocketPicksContext'
import type { EffectRow } from './effectRows'
import { SocketChoicesPicker } from './SocketChoicesPicker'

export function useSocketPicker(entries: readonly EffectRow[]): {
  ledgerRef: RefObject<HTMLDivElement | null>
  onFittedColumnsChange?: (columns: FittedLedgerColumns<EffectRow>) => void
  rowDisclosure: (row: EffectRow) => LedgerRowDisclosure | null
  picker: JSX.Element | null
} {
  const input = useContext(SocketPicksContext)
  const ledgerRef = useRef<HTMLDivElement>(null)
  const anchorRef = useRef<HTMLElement>(null)
  const [activeRowKey, setActiveRowKey] = useState<string | null>(null)
  const [fittedColumns, setFittedColumns] = useState<FittedLedgerColumns<EffectRow> | null>(null)
  const choiceRows =
    input.kind === 'preview' ? entries.filter((row) => row.socket?.choiceAddress) : []
  const activeRow = choiceRows.find((row) => row.key === activeRowKey)
  const clearHoverCards = useClearHoverCards()
  const closePicker = useCallback(() => setActiveRowKey(null), [])
  function rowDisclosure(row: EffectRow): LedgerRowDisclosure | null {
    if (!choiceRows.includes(row)) return null
    const socketKey = row.socketKey!
    return {
      isExpanded: row.key === activeRowKey,
      description: 'Opens a list of choices',
      clear:
        input.kind === 'preview' && input.picks.has(socketKey)
          ? {
              label: `Clear ${row.socket!.displayName}: ${row.name}`,
              onClear: () => {
                input.clear(socketKey)
                closePicker()
              },
            }
          : undefined,
      onToggle: () => {
        if (row.key === activeRowKey) {
          closePicker()
          return
        }
        anchorRef.current =
          ledgerRef.current?.querySelector<HTMLElement>(
            `[data-row-key="${CSS.escape(row.key)}"]`,
          ) ?? null
        if (!anchorRef.current) return
        clearHoverCards()
        setActiveRowKey(row.key)
      },
    }
  }
  return {
    ledgerRef,
    onFittedColumnsChange: choiceRows.length ? setFittedColumns : undefined,
    rowDisclosure,
    picker:
      activeRow && fittedColumns && input.kind === 'preview' ? (
        <SocketChoicesPicker
          key={activeRow.key}
          row={activeRow}
          fittedColumns={fittedColumns}
          input={input}
          anchorRef={anchorRef}
          onClose={closePicker}
        />
      ) : null,
  }
}
