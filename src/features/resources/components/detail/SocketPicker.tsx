import { useQueryClient } from '@tanstack/react-query'
import {
  useMemo,
  useLayoutEffect,
  createRef,
  type FocusEvent,
  type KeyboardEvent,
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
  type HoverCardPointerProps,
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
import { EffectRowLabel } from './EffectRowLabel'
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
interface ChoiceAnchor {
  nameProps?: HoverCardPointerProps
  onFocus: (event: FocusEvent<HTMLButtonElement>) => void
}

function choiceCardPlacement(
  choice: HTMLButtonElement,
  canFitBeside: (menu: HTMLElement) => boolean,
): { placement?: 'beside'; placementAnchor?: HTMLElement } {
  const menu = choice.closest<HTMLElement>('.anchored-menu')!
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
    if (hover.target()) hover.hide()
  }
  useLayoutEffect(() => {
    const target = hover.target()
    if (target && !target.isConnected) hover.hide()
  })
  function choiceAnchor(row: ChoicePartRow): ChoiceAnchor {
    const reference = row.choicePart === 'name' ? row.card : effectRowCard(row)
    const card = reference && nameHoverCard(queryClient, reference)
    if (!card)
      return {
        onFocus: (event) => {
          if (hover.isNavigationFocus(event.target)) hover.hide()
        },
      }
    const ref = createRef<HTMLSpanElement>()
    const show = (target: HTMLElement, openedBy: 'pointer' | 'focus'): void => {
      if (hover.target() === target) return
      const choice = target.closest('button')!
      hover.show(choice, card, {
        target,
        openedBy,
        ...choiceCardPlacement(choice, hover.canFitBeside),
      })
    }
    return {
      nameProps: {
        ref,
        onPointerMove: (event) => {
          if (event.pointerType !== 'mouse') return
          const { clientX: x, clientY: y } = event
          if (pointerPosition.current?.x === x && pointerPosition.current.y === y) return
          if (event.target instanceof Element && event.target.closest('[data-tip]')) return
          show(event.currentTarget, 'pointer')
        },
        onPointerLeave: (event) => {
          if (hover.target() === event.currentTarget) hover.hide()
        },
      },
      onFocus: (event) => {
        if (ref.current && hover.isNavigationFocus(event.target)) show(ref.current, 'focus')
      },
    }
  }
  function navigateChoices(event: KeyboardEvent<HTMLElement>): void {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
    const isSearch = event.target === searchRef.current
    const { key } = event
    if (key !== 'ArrowDown' && key !== 'ArrowUp' && (isSearch || (key !== 'Home' && key !== 'End')))
      return
    const buttons = optionsRef.current?.querySelectorAll('button')
    if (!buttons?.length) return
    const index = Array.from(buttons).findIndex((button) => button === event.target)
    if (!isSearch && (state.kind !== 'ready' || index < 0)) return
    event.preventDefault()
    event.stopPropagation()
    const last = buttons.length - 1
    if (key === 'Home') buttons[0].focus()
    else if (key === 'End') buttons[last].focus()
    else if (key === 'ArrowUp') buttons[isSearch ? last : Math.max(0, index - 1)].focus()
    else buttons[Math.min(index + 1, last)].focus()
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
      onEscape={hover.dismiss}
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
            onKeyDown={navigateChoices}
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
        onKeyDown={navigateChoices}
        onPointerMove={(event) => {
          if (event.pointerType === 'mouse')
            pointerPosition.current = { x: event.clientX, y: event.clientY }
        }}
        onMouseOver={(event) => {
          if (!(event.target instanceof Element && event.target.closest('[data-tip]'))) return
          const position = pointerPosition.current
          if (
            position &&
            Math.floor(position.x) === event.clientX &&
            Math.floor(position.y) === event.clientY &&
            event.currentTarget.contains(document.activeElement)
          ) {
            event.stopPropagation()
            return
          }
          hideCard()
        }}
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
                  choiceAnchor={choiceAnchor}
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
  choiceAnchor,
  hideCard,
}: Pick<SocketPickerProps, 'itemName' | 'onOpenItem' | 'fittedColumns'> & {
  choice: SocketChoice
  isSelected: boolean
  onPick: () => void
  choiceAnchor: (row: ChoicePartRow) => ChoiceAnchor
  hideCard: () => void
}): JSX.Element {
  const words = useSearchWords()
  const { minimumLevel, matched } = choice.kind === 'option' ? choice.option : choice.augment
  const { nameRow, lineRows } = useMemo(
    () => socketChoiceRows(choice, matched, { itemName, onOpenItem }, words),
    [choice, matched, itemName, onOpenItem, words],
  )
  const anchor = choiceAnchor(nameRow)
  const level = minimumLevel === null ? null : `ML ${minimumLevel}`
  return (
    <button
      type="button"
      className={`anchored-menu-row resources-socket-choice focus-ring-proxy${isSelected ? ' anchored-menu-row--selected' : ''}`}
      aria-pressed={isSelected}
      onClick={onPick}
      onFocus={anchor.onFocus}
      onBlur={hideCard}
    >
      <span className="resources-socket-choice__name" data-choice-part={nameRow.choicePart}>
        <span className="resources-choice-heading">
          <SearchFilters values={nameRow.filterValues}>
            <EffectRowLabel name={nameRow.name} notes={[]} nameProps={anchor.nameProps} />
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
            nameProps={choiceAnchor(lineRow).nameProps}
            fittedColumns={fittedColumns}
            row={lineRow}
            key={lineRow.key}
          />
        ))}
      </HintMarkContext>
    </button>
  )
}
