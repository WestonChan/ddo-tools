import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type JSX,
  type RefObject,
} from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Check, Search } from 'lucide-react'
import { resourcePath } from '../../../lib/resourcePaths'
import { hoverPrefetchNeighbours } from '../../../lib/hoverPrefetchNeighbours'
import { type Slug } from '../../../lib/api'
import {
  createHoverCard,
  ApiErrorNotice,
  ApiGate,
  LedgerTable,
  ROW_CARD_OPEN_DELAY_MS,
  SearchText,
  type LedgerColumn,
  type LedgerSort,
} from '../../../components'
import { ITEM_FIELDS } from './itemFields'
import { itemMatchReasons } from './itemMatchReasons'
import { searchText } from '../../../lib/searchWords'
import { DeclaredFilterChipRow } from '../filters/DeclaredFilterChipRow'
import { FilteredListErrorNotice } from '../filters/FilteredListErrorNotice'
import {
  RESOURCE_LIST_CONFIGURATION,
  setResourceListState,
  useResourceListColumnLayout,
  useItemMatchSources,
  useResourceListState,
} from '../resourceListState'
import { hasAppliedFilters } from '../filters/filterModel'
import { filterOnlyMatch, type ItemSummary } from '../queries/items'
import {
  declaredItemFilters,
  DEFAULT_ITEM_MATCH_SOURCES,
  EMPTY_ITEM_FILTERS,
  ITEM_MATCH_SOURCES,
  itemMatchSourcesFor,
  itemMatchParameters,
  type ItemColumnKey,
  type ItemListFilters,
  type ItemMatchSource,
  type ItemMatchSources,
} from '../queries/itemList'
import {
  useItemPage,
  itemPageQueryKey,
  prefetchItemCard,
  isItemCardReady,
} from '../queries/useItems'
import { StatusPlaceholder } from './StatusPlaceholder'
import { ItemHoverContent } from './detail/ResourceHoverCards'
import { useFilterOptionCards } from './filterOptionCards'

interface ItemPickerProps {
  activeSearchQuery: string
  category: 'items'
  selectedItemSlug: Slug | null
  searchInputRef?: RefObject<HTMLInputElement | null>
  onOpenItemFromHover?: (slug: Slug, name: string) => void
  onOpenItem?: (slug: Slug, query: string) => void
  rowToFocusSlug?: Slug | null
  onRowFocused?: () => void
}
const EMPTY_ITEMS: ItemSummary[] = []

const ITEM_LIST_SCOPE = { canListWeapons: true }

function reasonFits(reason: HTMLElement, limit: number): boolean {
  const part = reason.lastElementChild!
  const edge = Math.min(part.getBoundingClientRect().right, limit)
  const range = document.createRange()
  range.selectNodeContents(part)
  if (range.getBoundingClientRect().right <= edge + 0.5) return true
  if (part.classList.contains('resources-item-reason-names')) return false
  const mark = part.querySelector('mark:last-of-type')
  if (!mark) return false
  const context = document.createElement('canvas').getContext('2d')!
  context.font = getComputedStyle(part).font
  return mark.getBoundingClientRect().right + context.measureText('…').width <= edge
}

const ItemName = memo(function ItemName({
  item,
  columns,
}: {
  item: ItemSummary
  columns: readonly string[]
}): JSX.Element {
  const words = item.matched?.search?.words
  const reasons = itemMatchReasons(item, columns)
  const noteRef = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const note = noteRef.current
    if (!note || typeof ResizeObserver === 'undefined') return
    const parts = note.querySelectorAll<HTMLElement>('.resources-item-reason')
    const measure = (): void => {
      const limit = note.getBoundingClientRect().right
      const firstClipped = [...parts].findIndex((reason) => !reasonFits(reason, limit))
      note.style.visibility = firstClipped === 0 ? 'hidden' : ''
      parts.forEach((reason, index) => {
        reason.style.visibility = firstClipped >= 0 && index >= firstClipped ? 'hidden' : ''
      })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(note)
    for (const part of parts) observer.observe(part)
    document.fonts?.addEventListener('loadingdone', measure)
    return () => {
      observer.disconnect()
      document.fonts?.removeEventListener('loadingdone', measure)
    }
  }, [item, columns])
  return (
    <span className="resources-item-summary">
      <span className="resources-item-name">
        <SearchText text={item.name} words={words} />
      </span>
      {reasons.length > 0 && (
        <span ref={noteRef} className="resources-item-reasons">
          {reasons.map(({ key, text, names, words }, index) => (
            <span className="resources-item-reason" key={key}>
              {index > 0 && ', '}
              <span className="resources-item-reason-source">
                <SearchText text={text} words={words} />
              </span>
              {names && (
                <span className="resources-item-reason-names">
                  : <SearchText text={names} words={words} />
                </span>
              )}
            </span>
          ))}
        </span>
      )}
    </span>
  )
})

const ITEM_COLUMNS = [
  {
    key: 'name',
    label: 'Name',
    isFlexible: true,
    isPrimary: true,
    minWidth: 120,
    sortValue: (item) => item.name,
    render: (item, cell) => <ItemName item={item} columns={cell?.visibleColumnKeys ?? []} />,
  },
  {
    key: 'ml',
    ...ITEM_FIELDS['/minimum_level'],
    width: 44,
    minWidth: 40,
    isMonospaced: true,
    align: 'right',
    defaultSortDirection: 'desc',
    sortValue: (item) => item.minimumLevel,
    render: (item) => (
      <SearchText text={item.minimumLevel ?? '—'} words={item.matched?.search?.words} />
    ),
  },
  {
    key: 'slot',
    label: 'Slot',
    width: 92,
    minWidth: 72,
    sortValue: (item) => item.equipmentSlot,
    render: (item) => <SearchText text={item.equipmentSlot} words={item.matched?.search?.words} />,
  },
  {
    key: 'pack',
    label: 'Pack',
    width: 168,
    minWidth: 90,
    hiddenBelowPx: 600,
    sortValue: (item) => item.pack,
    render: (item) => <SearchText text={item.pack || '—'} words={item.matched?.search?.words} />,
  },
  {
    key: 'raid',
    label: 'Raid',
    width: 52,
    minWidth: 48,
    hiddenBelowPx: 600,
    defaultSortDirection: 'desc',
    sortValue: (item) => (item.isRaidLoot ? 1 : 0),
    render: (item) => (
      <span
        className={
          'resources-ledger-loot' + (item.isRaidLoot ? ' resources-ledger-loot--raid' : '')
        }
      >
        {item.isRaidLoot ? 'Yes' : '—'}
      </span>
    ),
  },
  {
    key: 'rare',
    label: 'Rare',
    width: 52,
    minWidth: 48,
    hiddenBelowPx: 600,
    defaultSortDirection: 'desc',
    sortValue: (item) => (item.isRareLoot ? 1 : 0),
    render: (item) => (
      <span
        className={
          'resources-ledger-loot' + (item.isRareLoot ? ' resources-ledger-loot--rare' : '')
        }
      >
        {item.isRareLoot ? 'Yes' : '—'}
      </span>
    ),
  },
] satisfies (LedgerColumn<ItemSummary> & { key: ItemColumnKey })[]

export function ItemPicker({
  activeSearchQuery,
  category,
  selectedItemSlug,
  searchInputRef,
  onOpenItemFromHover,
  onOpenItem,
  rowToFocusSlug = null,
  onRowFocused,
}: ItemPickerProps): JSX.Element {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const state = useResourceListState(category)
  const { filters, searchQuery, selectedSort, scrollTop } = state
  const matchSources = useItemMatchSources(state)
  const columnLayout = useResourceListColumnLayout(category)
  const setFilters = (filters: ItemListFilters): void => {
    setResourceListState(category, { filters })
  }
  const setSearchQuery = (searchQuery: string): void => {
    setResourceListState(category, { searchQuery })
  }
  const setSelectedSort = (selectedSort: LedgerSort | null): void => {
    setResourceListState(category, { selectedSort })
  }
  const setMatchSources = (change: Partial<ItemMatchSources>): void => {
    setResourceListState(category, change)
  }
  const pickerRootRef = useRef<HTMLDivElement>(null)
  const ownSearchInputRef = useRef<HTMLInputElement>(null)
  const effectiveSearchInputRef = searchInputRef ?? ownSearchInputRef
  const hasSearchWords = useMemo(
    () => searchText(activeSearchQuery).words.length > 0,
    [activeSearchQuery],
  )
  const [hasResolvedFirstPage, setHasResolvedFirstPage] = useState(false)
  const [initialScrollTop] = useState(scrollTop)
  const hasRestoredScrollRef = useRef(false)
  const lastRequestedPage = useRef<{ query: string; loadedCount: number } | null>(null)
  const resultCountId = useId()
  const effectiveSort =
    selectedSort ?? (activeSearchQuery ? null : RESOURCE_LIST_CONFIGURATION[category].initialSort)
  const itemPageQuery = useItemPage(
    filters,
    activeSearchQuery,
    matchSources,
    effectiveSort,
    ITEM_LIST_SCOPE,
  )

  useLayoutEffect(() => {
    const body = pickerRootRef.current?.querySelector<HTMLElement>('.ledger-body')
    if (!body) return
    if (!hasRestoredScrollRef.current && itemPageQuery.data && !itemPageQuery.isPlaceholderData) {
      body.scrollTop = initialScrollTop
      hasRestoredScrollRef.current = true
    }
    const rememberScroll = (): void => {
      setResourceListState(category, { scrollTop: body.scrollTop })
    }
    body.addEventListener('scroll', rememberScroll)
    return () => body.removeEventListener('scroll', rememberScroll)
  }, [category, initialScrollTop, itemPageQuery.data, itemPageQuery.isPlaceholderData])
  useEffect(() => {
    if (
      hasResolvedFirstPage ||
      (!itemPageQuery.data && !itemPageQuery.error) ||
      itemPageQuery.isPlaceholderData
    )
      return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasResolvedFirstPage(true)
  }, [
    hasResolvedFirstPage,
    itemPageQuery.data,
    itemPageQuery.error,
    itemPageQuery.isPlaceholderData,
  ])
  const itemsToShow = useMemo(() => {
    const items = itemPageQuery.data?.pages.flatMap((page) => page.items) ?? EMPTY_ITEMS
    if (hasSearchWords || !itemPageQuery.isPlaceholderData) return items
    return items.map((item) => {
      if (!item.matched?.search) return item
      return { ...item, matched: filterOnlyMatch(item.matched) }
    })
  }, [itemPageQuery.data, itemPageQuery.isPlaceholderData, hasSearchWords])
  const resultCount = itemPageQuery.data?.pages[0]?.total ?? 0
  const itemIndexBySlug = useMemo(
    () => new Map(itemsToShow.map((item, index) => [item.slug, index])),
    [itemsToShow],
  )
  const declarations = useMemo(() => declaredItemFilters(ITEM_LIST_SCOPE), [])
  const hasActiveFilters = hasAppliedFilters(declarations, filters)
  const filterOptionCards = useFilterOptionCards(declarations)
  const rowAt = useCallback((index: number) => itemsToShow[index], [itemsToShow])
  const rowKey = useCallback((item: ItemSummary) => item.slug, [])
  const pageQueryKey = JSON.stringify(
    itemPageQueryKey(filters, activeSearchQuery, matchSources, effectiveSort, ITEM_LIST_SCOPE),
  )
  const fetchNextPageNearEnd = useCallback(() => {
    if (
      itemPageQuery.hasNextPage &&
      !itemPageQuery.isFetchingNextPage &&
      !itemPageQuery.isPlaceholderData &&
      !itemPageQuery.isFetchNextPageError
    ) {
      if (
        lastRequestedPage.current?.query === pageQueryKey &&
        lastRequestedPage.current.loadedCount === itemsToShow.length
      )
        return
      lastRequestedPage.current = { query: pageQueryKey, loadedCount: itemsToShow.length }
      void itemPageQuery.fetchNextPage()
    }
  }, [itemPageQuery, pageQueryKey, itemsToShow.length])
  const resultQuery = hasSearchWords
    ? (itemPageQuery.data?.pages[0]?.searchQuery ?? activeSearchQuery)
    : ''
  const openItemDetail = useCallback(
    (item: ItemSummary) => {
      if (onOpenItem) onOpenItem(item.slug, resultQuery)
      else void navigate({ to: resourcePath(category, item.slug) })
    },
    [navigate, category, onOpenItem, resultQuery],
  )

  useEffect(() => {
    if (rowToFocusSlug === null) return
    const picker = pickerRootRef.current
    if (!picker) return
    const returnedItemIndex = itemsToShow.findIndex((item) => item.slug === rowToFocusSlug)
    const itemToFocus = itemsToShow[returnedItemIndex < 0 ? 0 : returnedItemIndex]
    if (!itemToFocus) {
      if (!itemPageQuery.isPending) {
        effectiveSearchInputRef.current?.focus()
        onRowFocused?.()
      }
      return
    }
    const focusReturnedRow = (): boolean => {
      const row = picker.querySelector<HTMLElement>(`[data-row-key="${itemToFocus.slug}"]`)
      if (!row) return false
      row.scrollIntoView?.({ block: 'nearest' })
      row.focus()
      onRowFocused?.()
      return true
    }
    if (focusReturnedRow()) return
    const body = picker.querySelector<HTMLElement>('.ledger-body')
    if (body) {
      const rowHeightPx = body.scrollHeight / itemsToShow.length
      body.scrollTop = Math.max(0, returnedItemIndex) * rowHeightPx
    }
    const observer = new MutationObserver(() => {
      if (focusReturnedRow()) observer.disconnect()
    })
    observer.observe(picker, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [rowToFocusSlug, onRowFocused, itemsToShow, itemPageQuery.isPending, effectiveSearchInputRef])

  function applyRemainingFilters(remainingFilters: ItemListFilters): void {
    setFilters(remainingFilters)
    queueMicrotask(() => effectiveSearchInputRef.current?.focus())
  }

  function clearAll(): void {
    setFilters(EMPTY_ITEM_FILTERS)
    setMatchSources(DEFAULT_ITEM_MATCH_SOURCES)
    queueMicrotask(() => effectiveSearchInputRef.current?.focus())
  }

  if (!hasResolvedFirstPage && !itemPageQuery.data && !itemPageQuery.error) {
    return (
      <ApiGate isPending={itemPageQuery.isPending}>
        <StatusPlaceholder reason="loading" />
      </ApiGate>
    )
  }

  return (
    <div className="resources-picker-inner" ref={pickerRootRef}>
      <div className="resources-search">
        <label className="search-well resources-search-well focus-ring-proxy focus-ring-proxy--container">
          <Search size={14} aria-hidden />
          <input
            ref={effectiveSearchInputRef}
            type="search"
            placeholder="Search…"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              event.stopPropagation()
              if (event.defaultPrevented) return
              event.preventDefault()
              if (searchQuery) setSearchQuery('')
            }}
            aria-label={'Search ' + category}
            aria-describedby={resultCountId}
            aria-keyshortcuts="/"
            className="search-well-input"
          />
          <kbd className="resources-search-shortcut" aria-hidden>
            /
          </kbd>
        </label>
      </div>
      <DeclaredFilterChipRow
        declarations={declarations}
        values={filters}
        onChange={setFilters}
        onClearAll={clearAll}
        resultCount={
          <span className="resources-result-count" id={resultCountId} aria-live="polite">
            {itemPageQuery.error &&
            !itemPageQuery.isFetchNextPageError ? null : (itemPageQuery.isFetching &&
                !itemPageQuery.isFetchingNextPage) ||
              itemPageQuery.isPlaceholderData ||
              (itemPageQuery.fetchStatus === 'paused' && !itemPageQuery.isFetchingNextPage) ? (
              'Loading…'
            ) : (
              <>
                <span className="num">{resultCount}</span>
                {resultCount === 1 ? ' result' : ' results'}
              </>
            )}
          </span>
        }
        focusFallbackRef={effectiveSearchInputRef}
        {...filterOptionCards}
        extraControls={{
          bonuses: (
            <MatchSourceCheckboxes
              sources={itemMatchSourcesFor('bonuses')}
              matchSources={matchSources}
              onChange={setMatchSources}
            />
          ),
          set: (
            <MatchSourceCheckboxes
              sources={itemMatchSourcesFor('set')}
              matchSources={matchSources}
              onChange={setMatchSources}
            />
          ),
        }}
      />
      <LedgerTable
        columns={ITEM_COLUMNS}
        {...columnLayout}
        rowCount={
          itemPageQuery.error && !itemPageQuery.isFetchNextPageError ? 0 : itemsToShow.length
        }
        rowAt={rowAt}
        rowKey={rowKey}
        onRowActivate={openItemDetail}
        navigationInputRef={effectiveSearchInputRef}
        hoverCard={(item) =>
          createHoverCard({
            kind: 'item',
            delayMs: ROW_CARD_OPEN_DELAY_MS,
            prefetch: () => {
              const index = itemIndexBySlug.get(item.slug)
              return prefetchItemCard(
                queryClient,
                item.slug,
                hoverPrefetchNeighbours(itemsToShow, index).map((nearbyItem) => nearbyItem.slug),
              )
            },
            isReady: () => isItemCardReady(queryClient, item.slug),
            render: () => (
              <ItemHoverContent
                itemSlug={item.slug}
                itemMatch={item.matched}
                matchParameters={itemMatchParameters(filters, matchSources)}
                onOpenItem={onOpenItemFromHover}
              />
            ),
          })
        }
        selectedRowKey={selectedItemSlug}
        isSortedExternally
        onNearEnd={fetchNextPageNearEnd}
        sort={effectiveSort}
        onSortChange={setSelectedSort}
        label={category + ' list'}
        emptyState={
          itemPageQuery.error && !itemPageQuery.isFetchNextPageError ? (
            <div className="resources-list-error">
              <div className="resources-status">
                <FilteredListErrorNotice
                  error={itemPageQuery.error}
                  declarations={declarations}
                  values={filters}
                  onChange={applyRemainingFilters}
                >
                  <ApiErrorNotice
                    error={itemPageQuery.error}
                    path="/v1/items"
                    onRetry={() => void itemPageQuery.refetch()}
                    additionalActions={
                      selectedSort && (
                        <button
                          type="button"
                          className="btn-ghost-sm"
                          onClick={() => setSelectedSort(null)}
                        >
                          Reset sort
                        </button>
                      )
                    }
                  />
                </FilteredListErrorNotice>
              </div>
            </div>
          ) : itemPageQuery.isPending ? (
            <StatusPlaceholder reason="loading" />
          ) : (
            <>
              <span>
                {hasActiveFilters
                  ? 'No items match your filters.'
                  : searchQuery
                    ? 'No items match your search.'
                    : 'No items found.'}
              </span>
              {hasActiveFilters && (
                <button type="button" className="btn-ghost-sm" onClick={clearAll}>
                  Clear filters
                </button>
              )}
            </>
          )
        }
      />
      {itemPageQuery.isFetchNextPageError && (
        <div className="resources-page-error">
          <FilteredListErrorNotice
            error={itemPageQuery.error}
            declarations={declarations}
            values={filters}
            onChange={applyRemainingFilters}
          >
            <ApiErrorNotice
              error={itemPageQuery.error}
              path="/v1/items"
              onRetry={() => void itemPageQuery.fetchNextPage()}
            />
          </FilteredListErrorNotice>
        </div>
      )}
    </div>
  )
}

interface MatchSourceCheckboxesProps {
  sources: ItemMatchSource[]
  matchSources: ItemMatchSources
  onChange: (change: Partial<ItemMatchSources>) => void
}

function MatchSourceCheckboxes({
  sources,
  matchSources,
  onChange,
}: MatchSourceCheckboxesProps): JSX.Element {
  return (
    <div className="resources-match-sources">
      {sources.map((source) => (
        <label
          key={source}
          className="resources-match-source focus-ring-proxy focus-ring-proxy--container"
          data-tip={ITEM_MATCH_SOURCES[source].hint}
        >
          <input
            type="checkbox"
            checked={matchSources[source]}
            onChange={(event) => onChange({ [source]: event.target.checked })}
          />
          <span className="resources-match-source-box" aria-hidden>
            {matchSources[source] && <Check size={10} />}
          </span>
          {ITEM_MATCH_SOURCES[source].label}
        </label>
      ))}
    </div>
  )
}
