import { useState, type JSX, type RefObject } from 'react'
import { useDebouncedValue } from '../../../../hooks'
import { useSocketChoices } from '../../queries/useSocketChoices'
import { socketChoiceRequest } from '../../queries/socketChoices'
import type { SocketPicksInput } from './socketPicks'
import type { EffectRow } from './effectRows'
import { SocketPicker, type SocketPickerState } from './SocketPicker'

export function SocketChoicesPicker({
  row,
  input,
  anchorRef,
  onClose,
}: {
  row: EffectRow
  input: Extract<SocketPicksInput, { kind: 'preview' }>
  anchorRef: RefObject<HTMLElement | null>
  onClose: () => void
}): JSX.Element {
  const socket = row.socket!
  const [searchQuery, setSearchQuery] = useState('')
  const debouncedQuery = useDebouncedValue(searchQuery, 250)
  const query = useSocketChoices(
    socket.choiceAddress,
    searchQuery ? debouncedQuery : '',
    socket.matchParameters,
  )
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
