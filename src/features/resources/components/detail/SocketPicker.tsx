import { useId, type JSX, type RefObject } from 'react'
import { Search } from 'lucide-react'
import { AnchoredMenu, ApiErrorNotice } from '../../../../components'
import type { Socket } from '../../queries/sockets'
import type { SocketPicksInput } from './socketPicks'
import type { AugmentSummary, SlotOption } from '../../queries/items'
import { socketChoiceKey, type SocketChoice } from '../../queries/socketChoices'
import { MatchLegend } from './MatchLegend'
import { matchEvidenceKinds } from './matchKinds'
import { titleCasedSlotLabel } from './titleCasedSlotLabel'
import { toEffectRow } from './effectRows'
import { EffectLine } from './EffectLine'
import { effectLineCell } from './effectLineColumns'

export type SocketPickerState =
  | { kind: 'loading' }
  | { kind: 'failed'; error: unknown; path: string; retry: () => void }
  | { kind: 'ready'; choices: readonly SocketChoice[]; total: number }

export interface SocketPickerProps {
  socket: Socket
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
  socket,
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
  const name = titleCasedSlotLabel(socket.label)
  const selected = input.picks.get(socketKey)
  const rows =
    state.kind === 'ready'
      ? state.choices.map((pick) => {
          const choice = pick.kind === 'option' ? pick.option : pick.augment
          return { pick, choice, matches: matchEvidenceKinds(choice.matched) }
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
      label={`${name} choices`}
      className="combobox-menu resources-socket-picker"
      onClose={(reason) => (reason === 'escape' ? closeAndFocusSocket() : onClose())}
    >
      <div className="resources-socket-picker__header">
        <strong>{name}</strong>
        {choiceKind === 'option' && state.kind === 'ready' && (
          <span>
            {state.total} {state.total === 1 ? 'choice' : 'choices'}
          </span>
        )}
        {selected && (
          <button
            type="button"
            className="btn-ghost-sm"
            onClick={() => {
              input.clear(socketKey)
              closeAndFocusSocket()
            }}
          >
            {choiceKind === 'augment' ? 'Remove' : 'Clear'}
          </button>
        )}
      </div>
      {choiceKind === 'augment' && (
        <div className="combobox-search-wrap">
          <label className="search-well combobox-search focus-ring-proxy focus-ring-proxy--container">
            <Search size={14} aria-hidden />
            <input
              type="search"
              className="search-well-input"
              aria-label={`Search ${name} choices`}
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
            {rows.map(({ pick, choice, matches }) => {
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
                  <SocketChoiceContents choice={choice} />
                </button>
              )
            })}
          </>
        )}
      </div>
    </AnchoredMenu>
  )
}

function SocketChoiceContents({ choice }: { choice: AugmentSummary | SlotOption }): JSX.Element {
  const effect = choice.effects.length === 1 ? toEffectRow(choice.effects[0], false) : null
  const level = choice.minimumLevel === null ? null : `ML ${choice.minimumLevel}`
  return (
    <>
      <span className="resources-socket-choice__heading">
        <span className="resources-socket-choice__name">
          <span>{choice.name}</span>
          <span className="resources-socket-choice__details">
            {effect?.type && (
              <>
                {effectLineCell(effect, 'type')}
                {level ? ' · ' : null}
              </>
            )}
            {level}
          </span>
        </span>
        {effect && (
          <span className="resources-socket-choice__value">{effectLineCell(effect, 'value')}</span>
        )}
      </span>
      {choice.effects.length > 1 &&
        choice.effects.map((effect, position) => (
          <EffectLine row={toEffectRow(effect, false)} key={position} />
        ))}
    </>
  )
}
