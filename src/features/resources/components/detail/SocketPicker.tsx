import { useQueryClient } from '@tanstack/react-query'
import {
  useMemo,
  useLayoutEffect,
  type PointerEvent,
  type FocusEvent,
  useId,
  useRef,
  type JSX,
  type RefObject,
} from 'react'
import { Search } from 'lucide-react'
import {
  HiddenComma,
  SearchText,
  SearchFilters,
  SearchWords,
  useSearchWords,
  useHoverCardControl,
  AnchoredMenu,
  ApiErrorNotice,
  type FittedLedgerColumns,
} from '../../../../components'
import { HintMarkContext } from '../../contexts/HintMarkContext'
import type { SocketPicksInput } from './socketPicks'
import { socketChoiceKey, type SocketChoice } from '../../queries/socketChoices'
import { nameHoverCard } from './referenceCards'
import { effectRowCard } from './effectRowCard'
import {
  socketChoiceRows,
  type ChoiceNameRow,
  type ChoiceLineRow,
  type EffectRow,
} from './effectRows'
import { EffectLine } from './EffectLine'

export type SocketPickerState =
  | { kind: 'loading' }
  | { kind: 'failed'; error: unknown; path: string; retry: () => void }
  | { kind: 'ready'; choices: readonly SocketChoice[]; total: number }

export interface SocketPickerProps extends Pick<EffectRow, 'itemName' | 'onOpenItem'> {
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

type ChoicePartRow = ChoiceNameRow | ChoiceLineRow
type ChoiceEvent = PointerEvent<HTMLElement> | FocusEvent<HTMLElement>

function pointedCard(
  nameRow: ChoiceNameRow,
  row: ChoicePartRow,
  element: HTMLElement,
): { card: ChoiceNameRow['card'] | null; element: HTMLElement } {
  return { card: row.choicePart === 'name' ? nameRow.card : effectRowCard(row), element }
}

function choiceCardPlacement(
  menu: HTMLElement,
  canFitBeside: (menu: HTMLElement) => boolean,
): { placement?: 'beside'; placementAnchor?: HTMLElement } {
  return canFitBeside(menu) ? { placement: 'beside', placementAnchor: menu } : {}
}

export function SocketPicker({
  itemName,
  onOpenItem,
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
  const queryClient = useQueryClient()
  const hover = useHoverCardControl()
  const pointedElement = useRef<HTMLElement | null>(null)
  const pointerPosition = useRef<{ x: number; y: number } | null>(null)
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
  function hideCard(): void {
    if (!pointedElement.current) return
    pointedElement.current = null
    hover.hide()
  }
  useLayoutEffect(() => {
    if (pointedElement.current && !pointedElement.current.isConnected) hideCard()
  })
  function showCard(nameRow: ChoiceNameRow, row: ChoicePartRow, event: ChoiceEvent): void {
    const element = event.currentTarget
    const isPointer = 'pointerType' in event
    if (isPointer) {
      if (event.pointerType !== 'mouse') return
      const { clientX: x, clientY: y } = event
      if (pointerPosition.current?.x === x && pointerPosition.current.y === y) return
      pointerPosition.current = { x, y }
      if (event.target instanceof Element && event.target.closest('[data-tip]')) {
        pointedElement.current = null
        return
      }
    } else if (!hover.isNavigationFocus(event.target)) return
    const pointed = pointedCard(nameRow, row, element)
    if (pointedElement.current === pointed.element) return
    const card = pointed.card && nameHoverCard(queryClient, pointed.card)
    if (!card) return hideCard()
    const menu = element.closest<HTMLElement>('.anchored-menu')!
    pointedElement.current = pointed.element
    hover.show(pointed.element.closest('button')!, card, {
      openedBy: isPointer ? 'pointer' : 'focus',
      placementAnchor: pointed.element,
      ...choiceCardPlacement(menu, hover.canFitBeside),
    })
  }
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
      onEscape={() => {
        if (!hover.dismiss()) return false
        pointedElement.current = null
        return true
      }}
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
            onChange={(event) => {
              hideCard()
              onSearchQueryChange(event.target.value)
            }}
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
              {rows.map((pick) => (
                <SocketChoiceButton
                  key={socketChoiceKey(pick)}
                  choice={pick}
                  itemName={itemName}
                  onOpenItem={onOpenItem}
                  fittedColumns={fittedColumns}
                  isSelected={
                    selected !== undefined && socketChoiceKey(selected) === socketChoiceKey(pick)
                  }
                  onPick={() => {
                    input.choose(socketKey, { ...pick, recipePosition: 0 })
                    closeAndFocusSocket()
                  }}
                  showCard={showCard}
                  hideCard={hideCard}
                />
              ))}
            </>
          )}
        </SearchWords>
      </div>
    </AnchoredMenu>
  )
}

function SocketChoiceButton({
  choice,
  fittedColumns,
  itemName,
  onOpenItem,
  isSelected,
  onPick,
  showCard,
  hideCard,
}: Pick<SocketPickerProps, 'itemName' | 'onOpenItem' | 'fittedColumns'> & {
  choice: SocketChoice
  isSelected: boolean
  onPick: () => void
  showCard: (name: ChoiceNameRow, row: ChoicePartRow, event: ChoiceEvent) => void
  hideCard: () => void
}): JSX.Element {
  const words = useSearchWords()
  const { minimumLevel, matched } = choice.kind === 'option' ? choice.option : choice.augment
  const { nameRow, lineRows } = useMemo(
    () => socketChoiceRows(choice, matched, { itemName, onOpenItem }, words),
    [choice, matched, itemName, onOpenItem, words],
  )
  const level = minimumLevel === null ? null : `ML ${minimumLevel}`
  return (
    <button
      type="button"
      className={`anchored-menu-row resources-socket-choice focus-ring-proxy${isSelected ? ' anchored-menu-row--selected' : ''}`}
      aria-pressed={isSelected}
      onClick={onPick}
      onFocus={(event) => showCard(nameRow, nameRow, event)}
      onBlur={hideCard}
      onPointerLeave={hideCard}
      onPointerMove={(event) => {
        if (event.target === event.currentTarget) showCard(nameRow, nameRow, event)
      }}
    >
      <span
        className="resources-socket-choice__name"
        onPointerMove={(event) => showCard(nameRow, nameRow, event)}
        data-choice-part={nameRow.choicePart}
      >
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
          <EffectLine
            onPointerMove={(event) => showCard(nameRow, lineRow, event)}
            fittedColumns={fittedColumns}
            row={lineRow}
            key={lineRow.key}
          />
        ))}
      </HintMarkContext>
    </button>
  )
}
