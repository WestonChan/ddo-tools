import {
  useEffect,
  useId,
  useRef,
  useState,
  type JSX,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import type { Slug } from '../lib/api'
import { isCutShort } from '../lib/cutTextHint'
import { hoverPrefetchNeighbours } from '../lib/hoverPrefetchNeighbours'
import { AnchoredMenu } from './AnchoredMenu'
import { factsAsPlainText } from './factsAsPlainText'
import {
  HINT_OPEN_DELAY_MS,
  createHoverCard,
  type HoverCard,
  useHoverCardControl,
} from './HoverCard'
import { searchText } from '../lib/searchWords'
import { SearchWords } from './cardSearch'
import { SearchText } from './SearchText'
import { SeparatedFacts } from './SeparatedFacts'
import './Combobox.css'

export type FilterOption = {
  value: string
  key?: string
  label: string
  nestedLabel?: string
  children?: FilterOption[]
  isNested?: boolean
  parentValue?: string
  detailSlug?: Slug
  matchedAlias?: string | null
} & ({ caption?: readonly string[]; itemCount?: never } | { itemCount: number; caption?: never })

interface ComboboxCommonProps {
  label: string
  anchorRef: RefObject<HTMLElement | null>
  options: FilterOption[]
  searchPlaceholder: string
  onRequestClose: () => void
  renderOption?: (option: FilterOption) => ReactNode
  searchControl?: ReactNode
  extraControl?: ReactNode
  isLoading?: boolean
  errorContent?: ReactNode
  onSearchChange?: (searchQuery: string) => void
  shouldFilterLocally?: boolean
  shouldPreserveOptionOrder?: boolean
  optionCount?: number
  optionCard?: (option: FilterOption, nearbyOptions: readonly FilterOption[]) => HoverCard | null
}

type ComboboxProps = ComboboxCommonProps &
  (
    | { value: string; onChange: (value: string) => void; values?: never }
    | { values: string[]; onChange: (values: string[]) => void; value?: never }
  )

export function Combobox(props: ComboboxProps): JSX.Element {
  const {
    label,
    anchorRef,
    options,
    searchPlaceholder,
    onRequestClose,
    renderOption,
    searchControl,
    extraControl,
    isLoading = false,
    errorContent,
    onSearchChange,
    shouldFilterLocally = true,
    shouldPreserveOptionOrder = false,
    optionCount,
    optionCard,
  } = props
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedOptions, setExpandedOptions] = useState<ReadonlyMap<string, boolean>>(
    () => new Map(),
  )
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [selectedAtOpen] = useState<ReadonlySet<string>>(
    () => new Set(props.values ?? (props.value ? [props.value] : [])),
  )
  const listId = useId()
  const searchRef = useRef<HTMLInputElement>(null)
  const optionRefs = useRef<Array<HTMLDivElement | null>>([])
  const hadErrorContent = useRef(Boolean(errorContent))
  useEffect(() => {
    const hasErrorContent = Boolean(errorContent)
    const isRecovering = hadErrorContent.current && !hasErrorContent
    hadErrorContent.current = hasErrorContent
    if (!isRecovering) return
    const focusedElement = document.activeElement
    if (!focusedElement || focusedElement === document.body) searchRef.current?.focus()
  }, [errorContent])
  const openedOption = useRef<{ index: number; option: FilterOption } | null>(null)
  const hover = useHoverCardControl()
  const isMultiple = props.values !== undefined
  const selectedValues: string[] = isMultiple ? props.values : props.value ? [props.value] : []
  const pinnedParentValues = new Set(
    options
      .filter(
        (option) =>
          selectedAtOpen.has(option.value) ||
          option.children?.some((child) => selectedAtOpen.has(child.value)),
      )
      .map((option) => option.value),
  )
  function isOptionExpanded(option: FilterOption): boolean {
    return (
      expandedOptions.get(option.value) ??
      Boolean(option.children?.some((child) => selectedValues.includes(child.value)))
    )
  }
  const isOrderPreserved = shouldPreserveOptionOrder && Boolean(searchQuery)
  const matchingOptions = (() => {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase()
    const pinnedOptions: FilterOption[] = []
    const remainingOptions: FilterOption[] = []
    for (const option of options) {
      if (
        shouldFilterLocally &&
        !option.label.toLocaleLowerCase().includes(normalizedQuery) &&
        !option.children?.some((child) => child.label.toLocaleLowerCase().includes(normalizedQuery))
      )
        continue
      if (!isOrderPreserved && pinnedParentValues.has(option.value)) pinnedOptions.push(option)
      else remainingOptions.push(option)
    }
    return [...pinnedOptions, ...remainingOptions].flatMap((option) => {
      if (!option.children?.length || !isOptionExpanded(option)) return [option]
      const isOptionMatched =
        Boolean(option.matchedAlias) || option.label.toLocaleLowerCase().includes(normalizedQuery)
      const children = option.children.filter(
        (child) => isOptionMatched || child.label.toLocaleLowerCase().includes(normalizedQuery),
      )
      return [
        option,
        ...children.map((child) => ({ ...child, isNested: true, parentValue: option.value })),
      ]
    })
  })()
  const availableOptions = errorContent ? [] : matchingOptions
  const activeIndex = Math.min(highlightedIndex, Math.max(0, availableOptions.length - 1))
  const activeOption = availableOptions[activeIndex]
  const shownOptionCount = availableOptions.filter((option) => !option.isNested).length
  const optionCards =
    optionCard &&
    availableOptions.map((option, index) =>
      optionCard(option, hoverPrefetchNeighbours(availableOptions, index)),
    )
  useEffect(() => {
    if (!openedOption.current) return
    const { index, option } = openedOption.current
    const current = availableOptions[index]
    if (
      current &&
      (current.key ?? current.value) === (option.key ?? option.value) &&
      current.detailSlug === option.detailSlug &&
      current.matchedAlias === option.matchedAlias
    )
      return
    hideOptionCards()
  })
  const firstUnpinnedIndex = availableOptions.findIndex(
    (option) => !pinnedParentValues.has(option.parentValue ?? option.value),
  )
  const dividerIndex = !isOrderPreserved && firstUnpinnedIndex > 0 ? firstUnpinnedIndex - 1 : -1

  const { words } = searchText(searchQuery)

  function hideOptionCards(): void {
    openedOption.current = null
    hover.hide()
  }

  function showCaptionHint(
    caption: HTMLElement,
    option: FilterOption,
    openedBy: 'focus' | 'pointer',
  ): void {
    const text = caption.querySelector('.combobox-option-caption-text')?.firstElementChild
    if (!text || !isCutShort(text)) return
    hover.show(
      caption,
      createHoverCard({
        kind: 'hint',
        delayMs: HINT_OPEN_DELAY_MS,
        render: () => factsAsPlainText(option.caption ?? []),
      }),
      { openedBy },
    )
  }

  function openOptionCard(
    index: number,
    card: HoverCard,
    row: HTMLElement,
    name?: HTMLElement,
  ): void {
    openedOption.current = { index, option: availableOptions[index] }
    hover.show(row, card, {
      target: name,
      openedBy: name ? 'pointer' : 'focus',
      besideMenu: row.closest<HTMLElement>('.anchored-menu')!,
    })
  }

  function isNewMouseTarget(event: PointerEvent<HTMLElement>): boolean {
    return event.pointerType === 'mouse' && hover.target() !== event.currentTarget
  }

  function leaveNameOrCaption(event: PointerEvent<HTMLElement>): void {
    if (hover.target() === event.currentTarget) hideOptionCards()
  }

  function chooseOption(option: FilterOption): void {
    hideOptionCards()
    if (props.values !== undefined) {
      if (props.values.includes(option.value)) {
        props.onChange(props.values.filter((selected) => selected !== option.value))
      } else {
        const replacedValues = props.values.filter(
          (selected) =>
            selected !== option.parentValue &&
            !option.children?.some((child) => child.value === selected),
        )
        props.onChange([...replacedValues, option.value])
      }
    } else {
      props.onChange(option.value)
      onRequestClose()
    }
  }

  function moveHighlight(delta: number): void {
    if (!availableOptions.length) return
    const nextIndex = (activeIndex + delta + availableOptions.length) % availableOptions.length
    setHighlightedIndex(nextIndex)
    const nextOption = optionRefs.current[nextIndex]
    if (!nextOption) return
    nextOption.scrollIntoView?.({ block: 'nearest' })
    const card = optionCards?.[nextIndex]
    if (card) return openOptionCard(nextIndex, card, nextOption)
    const caption = nextOption.querySelector<HTMLElement>('.combobox-option-caption')
    if (caption) showCaptionHint(caption, availableOptions[nextIndex], 'focus')
  }

  function setOptionExpanded(option: FilterOption, isExpanded: boolean): void {
    setExpandedOptions((previous) => new Map(previous).set(option.value, isExpanded))
  }

  return (
    <AnchoredMenu
      id={`${listId}-menu`}
      anchorRef={anchorRef}
      placement="below"
      widthPx={268}
      label={`${label} picker`}
      className="combobox-menu"
      onClose={onRequestClose}
      onEscape={() => {
        if (!hover.target()) return false
        hideOptionCards()
        return true
      }}
    >
      <div className="combobox-search-wrap">
        <label className="search-well combobox-search focus-ring-proxy focus-ring-proxy--container">
          <Search size={13} aria-hidden />
          <input
            ref={searchRef}
            role="combobox"
            aria-label={label}
            aria-autocomplete="list"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={availableOptions.length ? `${listId}-${activeIndex}` : undefined}
            placeholder={searchPlaceholder}
            className="search-well-input"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value)
              onSearchChange?.(event.target.value)
              setHighlightedIndex(0)
              hideOptionCards()
            }}
            onBlur={hideOptionCards}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' && event.key !== 'Alt') hideOptionCards()
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                moveHighlight(event.key === 'ArrowDown' ? 1 : -1)
              }
              if (event.key === 'Enter') {
                event.preventDefault()
                const option = availableOptions[activeIndex]
                if (option) chooseOption(option)
              }
              if (
                (event.key === 'ArrowRight' || event.key === 'ArrowLeft') &&
                activeOption?.children?.length
              ) {
                event.preventDefault()
                setOptionExpanded(activeOption, event.key === 'ArrowRight')
              }
            }}
          />
        </label>
        {searchControl}
      </div>
      <div className="combobox-options">
        <div
          id={listId}
          role="listbox"
          aria-label={label}
          aria-multiselectable={isMultiple || undefined}
        >
          <SearchWords value={words}>
            {availableOptions.length ? (
              availableOptions.map((option, index) => {
                const isSelected = selectedValues.includes(option.value)
                const card = optionCards?.[index]
                const label = option.nestedLabel ?? option.label
                const name = renderOption ? (
                  renderOption(option)
                ) : words.length ? (
                  <SearchText text={label} />
                ) : (
                  label
                )
                const isAliasShown = Boolean(option.matchedAlias) && !option.isNested
                return (
                  <div
                    key={option.key ?? option.value}
                    className={`combobox-option-wrap${index === dividerIndex ? ' combobox-option-wrap--divider' : ''}`}
                  >
                    <div
                      id={`${listId}-${index}`}
                      ref={(element) => {
                        optionRefs.current[index] = element
                      }}
                      role="option"
                      aria-selected={isSelected}
                      aria-label={
                        option.nestedLabel !== undefined
                          ? [option.label, option.itemCount]
                              .filter((part) => part !== undefined)
                              .join(' ')
                          : undefined
                      }
                      className={`combobox-option${index === activeIndex ? ' combobox-option--active' : ''}${option.isNested ? ' combobox-option--nested' : ''}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClickCapture={() => setHighlightedIndex(index)}
                      onClick={() => chooseOption(option)}
                    >
                      <span
                        className={`combobox-check${isSelected ? ' combobox-check--selected' : ''}`}
                      >
                        {isSelected && <Check size={11} aria-hidden />}
                      </span>
                      <span className="combobox-option-label">
                        {card ? (
                          <span
                            data-card-name=""
                            onPointerMove={(event) => {
                              if (!isNewMouseTarget(event)) return
                              const row = optionRefs.current[index]
                              if (row) openOptionCard(index, card, row, event.currentTarget)
                            }}
                            onPointerLeave={leaveNameOrCaption}
                          >
                            {name}
                          </span>
                        ) : (
                          name
                        )}
                      </span>
                      {option.itemCount !== undefined && (
                        <span className="combobox-option-count">{option.itemCount}</span>
                      )}
                      {option.caption && option.caption.length > 0 && (
                        <span
                          className={`combobox-option-caption${option.children?.length ? ' combobox-option-caption--expandable' : ''}`}
                          onPointerMove={(event) => {
                            if (!isNewMouseTarget(event)) return
                            if (hover.target()) hideOptionCards()
                            showCaptionHint(event.currentTarget, option, 'pointer')
                          }}
                          onPointerLeave={leaveNameOrCaption}
                          onClick={
                            option.children?.length
                              ? (event) => {
                                  event.stopPropagation()
                                  hideOptionCards()
                                  setOptionExpanded(option, !isOptionExpanded(option))
                                }
                              : undefined
                          }
                        >
                          <span className="combobox-option-caption-text">
                            <SeparatedFacts
                              facts={option.caption}
                              isOneLine
                              isContinued={isAliasShown}
                            />
                          </span>
                          {option.children?.length ? (
                            <ChevronDown
                              size={11}
                              className={
                                isOptionExpanded(option) ? 'combobox-option-chevron--open' : ''
                              }
                              aria-hidden
                            />
                          ) : null}
                        </span>
                      )}
                      {isAliasShown && (
                        <span className="combobox-option-alias">
                          also: <SearchText text={option.matchedAlias!} />
                        </span>
                      )}
                    </div>
                  </div>
                )
              })
            ) : errorContent ? null : isLoading ? (
              <div className="combobox-empty" role="status">
                Loading options…
              </div>
            ) : (
              <div className="combobox-empty">No matches.</div>
            )}
          </SearchWords>
        </div>
        {errorContent}
      </div>
      <div className="combobox-footer">
        <span>
          <SeparatedFacts
            facts={[
              `${shownOptionCount.toLocaleString()} of ${(optionCount ?? options.length).toLocaleString()}`,
              selectedValues.length > 0 && `${selectedValues.length} selected`,
            ]}
          />
        </span>
        {selectedValues.length > 0 && (
          <button
            type="button"
            onClick={() => {
              searchRef.current?.focus()
              if (props.values !== undefined) props.onChange([])
              else props.onChange('')
            }}
          >
            Clear
          </button>
        )}
      </div>
      {extraControl && <div className="combobox-extra">{extraControl}</div>}
    </AnchoredMenu>
  )
}
