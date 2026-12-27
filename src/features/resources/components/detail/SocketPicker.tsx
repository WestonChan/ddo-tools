import { useId, type JSX, type RefObject } from 'react'
import { Search } from 'lucide-react'
import { SearchText, AnchoredMenu, ApiErrorNotice } from '../../../../components'
import { HintMarkContext } from '../../contexts/HintMarkContext'
import type { SocketPicksInput } from './socketPicks'
import { socketChoiceKey, type SocketChoice } from '../../queries/socketChoices'
import { MatchLegend } from './MatchLegend'
import { matchEvidenceKinds } from './matchKinds'
import { socketChoiceRows } from './effectRows'
import { EffectLine } from './EffectLine'

export type SocketPickerState =
  | { kind: 'loading' }
  | { kind: 'failed'; error: unknown; path: string; retry: () => void }
  | { kind: 'ready'; choices: readonly SocketChoice[]; total: number }

export interface SocketPickerProps {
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
  words,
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
  const rows =
    state.kind === 'ready'
      ? state.choices.map((pick) => {
          const choice = pick.kind === 'option' ? pick.option : pick.augment
          return { pick, matches: matchEvidenceKinds(choice.matched) }
        })
      : []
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
      {choiceKind === 'augment' && (
        <div className="combobox-search-wrap">
          <label className="search-well combobox-search focus-ring-proxy focus-ring-proxy--container">
            <Search size={14} aria-hidden />
            <input
              type="search"
              className="search-well-input"
              aria-label={`Search ${slotName} choices`}
              placeholder="Search augments"
              value={searchQuery}
              onChange={(event) => onSearchQueryChange(event.target.value)}
            />
          </label>
        </div>
      )}
      <div className="resources-socket-options">
        {state.kind === 'loading' ? (
          <p role="status">Loading choices…</p>
        ) : state.kind === 'failed' ? (
          <ApiErrorNotice
            error={state.error}
            path={state.path}
            onRetry={state.retry}
            missingResourceName="socket choices"
            isCompact
          />
        ) : (
          <>
            <MatchLegend matches={rows.flatMap((row) => row.matches)} />
            {state.choices.length === 0 && (
              <p role="status">
                {searchQuery ? 'Nothing matches that filter.' : 'No choices served'}
              </p>
            )}
            {rows.map(({ pick, matches }) => {
              const isSelected =
                selected !== undefined && socketChoiceKey(selected) === socketChoiceKey(pick)
              return (
                <button
                  key={socketChoiceKey(pick)}
                  type="button"
                  className={`anchored-menu-row resources-socket-choice focus-ring-proxy${isSelected ? ' anchored-menu-row--selected' : ''}${matches.length ? ' resources-socket-choice--matched' : ''}`}
                  data-match-kinds={matches.join(' ')}
                  aria-pressed={isSelected}
                  onClick={() => {
                    input.choose(socketKey, { ...pick, recipePosition: 0 })
                    closeAndFocusSocket()
                  }}
                >
                  <SocketChoiceContents choice={pick} words={words} />
                </button>
              )
            })}
          </>
        )}
      </div>
    </AnchoredMenu>
  )
}

function SocketChoiceContents({
  choice,
  words,
}: {
  choice: SocketChoice
  words?: readonly string[]
}): JSX.Element {
  const { minimumLevel } = choice.kind === 'option' ? choice.option : choice.augment
  const { nameRow, lineRows } = socketChoiceRows(choice, null)
  const level = minimumLevel === null ? null : `ML ${minimumLevel}`
  return (
    <>
      <span className="resources-socket-choice__name" data-choice-part={nameRow.choicePart}>
        <span className="resources-choice-heading">
          <SearchText text={nameRow.name} words={words} />
        </span>
        <span className="resources-socket-choice__details">{level}</span>
      </span>
      <HintMarkContext value="insideButton">
        {lineRows.map((lineRow) => (
          <EffectLine row={{ ...lineRow, searchWords: words }} key={lineRow.key} />
        ))}
      </HintMarkContext>
    </>
  )
}
