import { memo, useId, useRef, type JSX, type RefObject } from 'react'
import { Search } from 'lucide-react'
import {
  HiddenComma,
  SearchText,
  SearchFilters,
  SearchWords,
  useSearchWords,
  AnchoredMenu,
  ApiErrorNotice,
  type FittedLedgerColumns,
} from '../../../../components'
import { HintMarkContext } from '../../contexts/HintMarkContext'
import type { SocketPicksInput } from './socketPicks'
import { socketChoiceKey, type SocketChoice } from '../../queries/socketChoices'
import { socketChoiceRows, type EffectRow } from './effectRows'
import { EffectLine } from './EffectLine'

export type SocketPickerState =
  | { kind: 'loading' }
  | { kind: 'failed'; error: unknown; path: string; retry: () => void }
  | { kind: 'ready'; choices: readonly SocketChoice[]; total: number }

export interface SocketPickerProps {
  fittedColumns: FittedLedgerColumns<EffectRow>
  words?: readonly string[]
  slotName: string
  socketKey: string
  choiceKind: 'augment' | 'option'
  input: Extract<SocketPicksInput, { kind: 'preview' }>
  anchorRef: RefObject<HTMLElement | null>
  state: SocketPickerState
  searchQuery: string
  onSearchQueryChange: (query: string) => void
  onClose: () => void
}

export function SocketPicker({
  fittedColumns,
  words = [],
  slotName,
  socketKey,
  choiceKind,
  input,
  anchorRef,
  state,
  searchQuery,
  onSearchQueryChange,
  onClose,
}: SocketPickerProps): JSX.Element {
  const id = useId()
  const selected = input.picks.get(socketKey)
  const searchRef = useRef<HTMLInputElement>(null)
  const optionsRef = useRef<HTMLDivElement>(null)
  const selectOnOpen = useRef(Boolean(searchQuery))
  const choices = state.kind === 'ready' ? state.choices : []
  const showSelected =
    selected &&
    searchQuery.trim() &&
    !choices.some((choice) => socketChoiceKey(choice) === socketChoiceKey(selected))
  const rows = showSelected ? [selected, ...choices] : choices
  function closeAndFocusSocket(): void {
    onClose()
    anchorRef.current?.focus()
  }
  return (
    <AnchoredMenu
      id={id}
      anchorRef={anchorRef}
      placement="below"
      widthPx="anchor"
      label={`${slotName} choices`}
      className="combobox-menu resources-socket-picker"
      onClose={(reason) => (reason === 'escape' ? closeAndFocusSocket() : onClose())}
    >
      <div className="combobox-search-wrap">
        <label className="search-well combobox-search focus-ring-proxy focus-ring-proxy--container">
          <Search size={14} aria-hidden />
          <input
            ref={searchRef}
            type="search"
            className="search-well-input"
            aria-label={`Search ${slotName} choices`}
            placeholder={choiceKind === 'augment' ? 'Search augments' : 'Search options'}
            onFocus={(event) => {
              if (selectOnOpen.current) event.currentTarget.select()
              selectOnOpen.current = false
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey)
                return
              if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
              const buttons = optionsRef.current?.querySelectorAll('button')
              if (!buttons?.length) return
              event.preventDefault()
              event.stopPropagation()
              buttons[event.key === 'ArrowDown' ? 0 : buttons.length - 1].focus()
            }}
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
          />
        </label>
      </div>
      <div
        ref={optionsRef}
        className="resources-socket-options"
        data-column-layout={fittedColumns.layout}
      >
        <SearchWords value={words}>
          {state.kind === 'loading' ? (
            <p role="status">Loading choices…</p>
          ) : state.kind === 'failed' ? (
            <ApiErrorNotice
              error={state.error}
              path={state.path}
              onRetry={() => {
                searchRef.current?.focus()
                state.retry()
              }}
              missingResourceName="socket choices"
              isCompact
            />
          ) : (
            <>
              {state.choices.length === 0 && (
                <p role="status">
                  {searchQuery ? 'Nothing matches that filter.' : 'No choices served'}
                </p>
              )}
              {rows.map((pick) => {
                const isSelected =
                  selected !== undefined && socketChoiceKey(selected) === socketChoiceKey(pick)
                return (
                  <button
                    key={socketChoiceKey(pick)}
                    type="button"
                    className={`anchored-menu-row resources-socket-choice focus-ring-proxy${isSelected ? ' anchored-menu-row--selected' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      input.choose(socketKey, { ...pick, recipePosition: 0 })
                      closeAndFocusSocket()
                    }}
                  >
                    <SocketChoiceContents choice={pick} fittedColumns={fittedColumns} />
                  </button>
                )
              })}
            </>
          )}
        </SearchWords>
      </div>
    </AnchoredMenu>
  )
}

const SocketChoiceContents = memo(function SocketChoiceContents({
  choice,
  fittedColumns,
}: {
  fittedColumns: FittedLedgerColumns<EffectRow>
  choice: SocketChoice
}): JSX.Element {
  const words = useSearchWords()
  const { minimumLevel, matched } = choice.kind === 'option' ? choice.option : choice.augment
  const { nameRow, lineRows } = socketChoiceRows(choice, matched, words)
  const level = minimumLevel === null ? null : `ML ${minimumLevel}`
  return (
    <>
      <span className="resources-socket-choice__name" data-choice-part={nameRow.choicePart}>
        <span className="resources-choice-heading">
          <SearchFilters values={nameRow.filterValues}>
            <SearchText text={nameRow.name} />
          </SearchFilters>
        </span>
        {level && (
          <>
            <HiddenComma />
            <span className="resources-socket-choice__details">
              <SearchText text={level} />
            </span>
          </>
        )}
      </span>
      <HintMarkContext value="insideButton">
        {lineRows.map((lineRow) => (
          <EffectLine fittedColumns={fittedColumns} row={lineRow} key={lineRow.key} />
        ))}
      </HintMarkContext>
    </>
  )
})
