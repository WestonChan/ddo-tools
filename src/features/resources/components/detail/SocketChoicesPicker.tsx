import { useMemo, useState, type JSX, type RefObject } from 'react'
import { searchText } from '../../../../lib/searchWords'
import { useDebouncedValue } from '../../../../hooks'
import { useSocketChoices } from '../../queries/useSocketChoices'
import { socketChoiceRequest } from '../../queries/socketChoices'
import type { SocketPicksInput } from './socketPicks'
import type { EffectRow } from './effectRows'
import { SocketPicker, type SocketPickerProps, type SocketPickerState } from './SocketPicker'

export function SocketChoicesPicker({
  row,
  fittedColumns,
  input,
  anchorRef,
  onClose,
}: {
  row: EffectRow
  fittedColumns: SocketPickerProps['fittedColumns']
  input: Extract<SocketPicksInput, { kind: 'preview' }>
  anchorRef: RefObject<HTMLElement | null>
  onClose: () => void
}): JSX.Element {
  const socket = row.socket!
  const [searchQuery, setSearchQuery] = useState(() => socket.searchWords?.join(' ') ?? '')
  const debouncedQuery = useDebouncedValue(searchQuery, 250)
  const activeQuery = searchQuery.trim() ? debouncedQuery.trim() : ''
  const { words } = useMemo(() => searchText(activeQuery), [activeQuery])
  const query = useSocketChoices(socket.choiceAddress, activeQuery, socket.matchParameters)
  const state: SocketPickerState = query.error
    ? {
        kind: 'failed',
        error: query.error,
        path: socketChoiceRequest(socket.choiceAddress!).path,
        retry: () => void query.refetch(),
      }
    : query.data
      ? { kind: 'ready', choices: query.data, total: query.data.length }
      : { kind: 'loading' }
  return (
    <SocketPicker
      fittedColumns={fittedColumns}
      itemName={row.itemName}
      onOpenItem={row.onOpenItem}
      words={words}
      slotName={socket.displayName}
      socketKey={row.socketKey!}
      choiceKind={socket.choiceAddress!.kind}
      input={input}
      anchorRef={anchorRef}
      state={state}
      searchQuery={searchQuery}
      onSearchQueryChange={setSearchQuery}
      onClose={onClose}
    />
  )
}
