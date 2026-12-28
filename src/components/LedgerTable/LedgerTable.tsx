import { SearchText } from '../SearchText'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type JSX,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import { List, type ListImperativeAPI, type RowComponentProps } from 'react-window'
import { useHoverCard, type HoverCardOptions } from '../HoverCard'
import { useRovingGroup } from '../../hooks'
import { FoldArrow } from '../FoldArrow'
import {
  nextLedgerSort,
  reorderedColumnKeys,
  resolvedColumnOrder,
  resizedDividerWidths,
  sortedLedgerRows,
  visibleLedgerRows,
  resolvedLedgerColumns,
  fittedLedgerColumns,
  type FittedLedgerColumns,
  type LedgerCell,
  type LedgerColumn,
  type LedgerRowKind,
  type LedgerSort,
} from './ledgerModel'
import './LedgerTable.css'

export interface LedgerColumnLayout {
  columnOrder: string[]
  onColumnOrderChange: (order: string[]) => void
  columnWidths: Record<string, number>
  onColumnWidthsChange: (widths: Record<string, number>) => void
}

interface LedgerTableProps<Row> extends Partial<LedgerColumnLayout> {
  columns: LedgerColumn<Row>[]
  rowCount: number
  rowAt: (index: number) => Row
  rowKey: (row: Row) => string | number
  gutters?: LedgerGutters<Row>
  shouldFitColumns?: boolean
  onFittedColumnsChange?: (columns: FittedLedgerColumns<Row>) => void
  navigationInputRef?: RefObject<HTMLInputElement | null>
  selectedRowKey?: string | number | null
  sort?: LedgerSort | null
  onSortChange?: (sort: LedgerSort) => void
  initialSort?: LedgerSort | null
  isDense?: boolean
  hasColumnHeaders?: boolean
  viewportWidth?: number
  emptyState?: ReactNode
  label?: string
  hoverCard?: (row: Row) => HoverCardOptions | null
  isNestedRow?: (row: Row) => boolean
  isSortedExternally?: boolean
  onNearEnd?: () => void
}

export interface LedgerRowDisclosure {
  isExpanded: boolean
  description: string
  onToggle: () => void
  clear?: { label: string; onClear: () => void }
}

interface LedgerGutters<Row> {
  startPx: number
  endPx: number
  renderStart?: (row: Row) => ReactNode
}

type LedgerRowInteraction<Row> =
  | {
      onRowActivate: (row: Row, activationSource: 'pointer' | 'keyboard') => void
      rowDisclosure?: never
    }
  | { onRowActivate?: never; rowDisclosure: (row: Row) => LedgerRowDisclosure | null }

type LedgerHeadings<Row> =
  | {
      rowKind: (row: Row) => LedgerRowKind
      renderHeading: (row: Row, isExpanded?: boolean) => ReactNode
    }
  | { rowKind?: never; renderHeading?: never }

type LedgerBody =
  | {
      isVirtualized: false
      insertedLine?: { afterRowCount: number; content: ReactNode } | null
    }
  | { isVirtualized?: true; insertedLine?: never }

interface LedgerRowProps<Row> {
  visibleColumnKeys: readonly string[]
  rows: Row[]
  fittedColumns: FittedLedgerColumns<Row>
  rowKey: (row: Row) => string | number
  onRowActivate?: (row: Row, activationSource: 'pointer' | 'keyboard') => void
  rowDisclosure?: (row: Row) => LedgerRowDisclosure | null
  gutters?: LedgerGutters<Row>
  shouldFitColumns: boolean
  onRowKeyDown: (event: KeyboardEvent<HTMLDivElement>, index: number) => void
  onFocusedIndexChange: (index: number) => void
  tabStopIndex: number | null
  onTabStopFocus: (index: number) => boolean
  bodyId: string
  selectedRowKey: string | number | null
  rowKind: LedgerHeadings<Row>['rowKind']
  renderHeading: LedgerHeadings<Row>['renderHeading']
  expandedHeadingKeys: ReadonlySet<string | number>
  onToggleHeading: (key: string | number) => void
  hoverCard?: (row: Row) => HoverCardOptions | null
  isNestedRow?: (row: Row) => boolean
}

function columnStyle<Row>(
  column: LedgerColumn<Row>,
  widths: Record<string, number>,
  shouldFitColumns = false,
  endGutter = 0,
): CSSProperties {
  const width = widths[column.key] ?? column.width
  return column.isFlexible && !(shouldFitColumns && width !== undefined)
    ? { flex: '1 1 0', minWidth: column.minWidth + endGutter }
    : {
        flex: '0 0 ' + ((width ?? column.minWidth) + endGutter) + 'px',
        minWidth: column.minWidth + endGutter,
      }
}

export function LedgerRowCells<Row>({
  row,
  fittedColumns: { columns, widths, stackedColumns },
  shouldFitColumns,
  primaryCell,
  renderInline,
}: {
  row: Row
  fittedColumns: FittedLedgerColumns<Row>
  shouldFitColumns: boolean
  primaryCell?: LedgerCell
  renderInline?: (key: string, content: ReactNode) => ReactNode
}): JSX.Element {
  const Cell = renderInline ? 'span' : 'div'
  return (
    <>
      {columns.map((column) => {
        const content = column.render(row, column.isPrimary ? primaryCell : undefined)
        return (
          <Cell
            key={column.key}
            role={renderInline ? undefined : 'cell'}
            className={
              'ledger-cell' +
              (column.isPrimary ? ' ledger-cell--primary' : '') +
              (column.align === 'right' ? ' ledger-cell--right' : '') +
              (column.isMonospaced ? ' num' : '')
            }
            style={{
              ...columnStyle(column, widths, shouldFitColumns),
              textAlign: column.align ?? 'left',
            }}
          >
            {renderInline ? renderInline(column.key, content) : content}
            {column.isPrimary &&
              stackedColumns.map(({ key, stacked }) => {
                const stackedContent = stacked && 'render' in stacked && stacked.render(row)
                return (
                  <Cell className="ledger-stacked-cell" key={key} data-column-key={key}>
                    {renderInline ? renderInline(key, stackedContent) : stackedContent}
                  </Cell>
                )
              })}
          </Cell>
        )
      })}
    </>
  )
}

function LedgerRow<Row>({
  visibleColumnKeys,
  index,
  style,
  rows,
  fittedColumns,
  rowKey,
  onRowActivate,
  rowDisclosure,
  gutters,
  shouldFitColumns,
  onRowKeyDown,
  onFocusedIndexChange,
  tabStopIndex,
  onTabStopFocus,
  bodyId,
  selectedRowKey,
  rowKind,
  renderHeading,
  expandedHeadingKeys,
  onToggleHeading,
  hoverCard,
  isNestedRow,
}: LedgerRowProps<Row> & {
  index: number
  style?: CSSProperties
}): JSX.Element | null {
  const pendingMouseFocus = useRef(false)
  const row = rows[index]
  const hoverOptions = row ? hoverCard?.(row) : null
  const { actingProps, nameProps, keyboardProps } = useHoverCard({
    ...(hoverOptions ?? { kind: '', delayMs: 0, render: () => null }),
    isRow: true,
    getBesideElement: (anchor) => anchor.querySelector<HTMLElement>('.ledger-cell--primary'),
    getFocusElement: (name) => name.closest<HTMLElement>('.ledger-row'),
  })
  if (!row) return null
  const kind = rowKind?.(row) ?? 'row'
  const isHeading = kind !== 'row'
  const isCollapsibleHeading = kind === 'collapsibleHeading'
  const isNavigable = kind === 'row' || isCollapsibleHeading
  const isExpanded = expandedHeadingKeys.has(rowKey(row))
  const isSelected = rowKey(row) === selectedRowKey
  const disclosure = isHeading ? null : rowDisclosure?.(row)
  const isActionable = !isHeading && (!!onRowActivate || !!disclosure)
  const doesRowAct = isActionable || isCollapsibleHeading
  const rowCard = hoverOptions && doesRowAct ? actingProps : null
  const nameCard = hoverOptions && !doesRowAct ? { nameProps, keyboardProps } : null
  const cardFocus = rowCard ?? nameCard?.keyboardProps
  return (
    <div
      role="row"
      id={`${bodyId}-row-${index}`}
      data-row-index={index}
      data-row-key={rowKey(row)}
      data-hover-card-kind={hoverOptions?.kind}
      className={
        'ledger-row focus-ring-proxy focus-ring-row' +
        (doesRowAct ? '' : ' focus-ring-row--inert') +
        (gutters ? ' ledger-row--gutters' : '') +
        (isActionable ? ' ledger-row--actionable' : '') +
        (disclosure?.isExpanded ? ' ledger-row--open' : '') +
        (isSelected ? ' ledger-row--selected' : '') +
        (isNestedRow?.(row) ? ' ledger-row--nested focus-ring-row--nested' : '') +
        (isSelected || disclosure?.isExpanded ? ' focus-ring-row--selected' : '') +
        (isHeading
          ? ` ledger-row--${isCollapsibleHeading ? 'heading ledger-row--collapsible' : kind}`
          : '')
      }
      style={style}
      tabIndex={isNavigable && index === tabStopIndex ? 0 : -1}
      aria-expanded={isCollapsibleHeading ? isExpanded : disclosure?.isExpanded}
      aria-description={disclosure?.description}
      aria-current={isSelected || undefined}
      data-hover-card-pinned={cardFocus?.['data-hover-card-pinned']}
      onMouseDown={(event) => {
        if (
          index !== tabStopIndex ||
          event.button !== 0 ||
          event.defaultPrevented ||
          event.currentTarget === document.activeElement
        )
          return
        pendingMouseFocus.current = true
        window.setTimeout(() => {
          pendingMouseFocus.current = false
        }, 0)
      }}
      onFocus={(event) => {
        if (event.target !== event.currentTarget || !isNavigable) return
        if (pendingMouseFocus.current) pendingMouseFocus.current = false
        else if (onTabStopFocus(index)) return
        onFocusedIndexChange(index)
        cardFocus?.onFocus(event)
      }}
      onBlur={cardFocus?.onBlur}
      onClick={() => {
        if (isCollapsibleHeading) onToggleHeading(rowKey(row))
        else if (disclosure) disclosure.onToggle()
        else if (!isHeading) onRowActivate?.(row, 'pointer')
      }}
      onKeyDown={(event) => {
        nameCard?.keyboardProps.onKeyDown(event)
        if (isNavigable) onRowKeyDown(event, index)
      }}
      onMouseEnter={rowCard?.onMouseEnter}
      onMouseLeave={rowCard?.onMouseLeave}
      onKeyUpCapture={cardFocus?.onKeyUp}
    >
      {isHeading ? (
        <div role="cell" className="ledger-heading-cell">
          {renderHeading?.(row, isCollapsibleHeading ? isExpanded : undefined)}
        </div>
      ) : (
        <>
          {gutters && (
            <span className="ledger-start-gutter" style={{ flex: `0 0 ${gutters.startPx}px` }}>
              {gutters.renderStart?.(row)}
            </span>
          )}
          <LedgerRowCells
            row={row}
            fittedColumns={fittedColumns}
            shouldFitColumns={shouldFitColumns}
            primaryCell={{ visibleColumnKeys, nameProps: nameCard?.nameProps }}
          />
          {(gutters || disclosure) && (
            <span
              className="ledger-end-gutter"
              role={disclosure?.clear ? 'cell' : undefined}
              style={gutters ? { flex: `0 0 ${gutters.endPx}px` } : undefined}
            >
              {disclosure?.clear && (
                <button
                  type="button"
                  className="ledger-row-clear focus-ring-proxy"
                  aria-label={disclosure.clear.label}
                  data-tip="Clear"
                  onClick={(event) => {
                    event.stopPropagation()
                    const rowElement = event.currentTarget.closest<HTMLElement>('[role="row"]')
                    disclosure.clear!.onClear()
                    rowElement?.focus()
                  }}
                >
                  <X size={12} aria-hidden />
                </button>
              )}
              {disclosure && <FoldArrow isExpanded={disclosure.isExpanded} />}
            </span>
          )}
        </>
      )}
    </div>
  )
}

function VirtualLedgerRow<Row>(props: RowComponentProps<LedgerRowProps<Row>>): JSX.Element | null {
  return <LedgerRow {...props} />
}

function movedColumnAnnouncement(label: string, position: number, count: number): string {
  return `${label} moved to position ${position} of ${count}.`
}

function headerDragAnnouncements<Row>(visibleColumns: LedgerColumn<Row>[]): Announcements {
  function columnLabel(id: string | number): string {
    return visibleColumns.find((column) => column.key === String(id))?.label ?? String(id)
  }

  return {
    onDragStart: ({ active }) => `Picked up ${columnLabel(active.id)}.`,
    onDragOver: ({ active, over }) => {
      const label = columnLabel(active.id)
      if (!over) return `${label} is not over a column.`
      if (active.id === over.id) return `Picked up ${label}.`
      return `${label} is over ${columnLabel(over.id)}.`
    },
    onDragEnd: ({ active, over }) => {
      const label = columnLabel(active.id)
      const destinationIndex = visibleColumns.findIndex((column) => column.key === String(over?.id))
      if (destinationIndex < 0) return `Move of ${label} cancelled.`
      if (active.id === over?.id) {
        return `${label} stayed at position ${destinationIndex + 1} of ${visibleColumns.length}.`
      }
      return movedColumnAnnouncement(label, destinationIndex + 1, visibleColumns.length)
    },
    onDragCancel: ({ active }) => `Move of ${columnLabel(active.id)} cancelled.`,
  }
}

interface HeaderCellProps<Row> {
  column: LedgerColumn<Row>
  widths: Record<string, number>
  isFirst: boolean
  endGutter: number
  shouldFitColumns: boolean
  isSorted: boolean
  isFocusedColumn: boolean
  sortDirection: 'asc' | 'desc' | null
  onSort: () => void
  onFocusColumn: () => void
  onNavigateColumn: (key: string, direction: -1 | 1 | 'first' | 'last') => void
  onMoveColumn: (key: string, direction: -1 | 1) => void
  onResize: (event: PointerEvent<HTMLSpanElement>, column: LedgerColumn<Row>) => void
}

function HeaderCell<Row>({
  column,
  widths,
  isFirst,
  endGutter,
  shouldFitColumns,
  isSorted,
  isFocusedColumn,
  sortDirection,
  onSort,
  onFocusColumn,
  onNavigateColumn,
  onMoveColumn,
  onResize,
}: HeaderCellProps<Row>): JSX.Element {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({ id: column.key })
  const setHeaderRef = useCallback(
    (node: HTMLDivElement | null) => {
      setNodeRef(node)
      setActivatorNodeRef(node)
    },
    [setNodeRef, setActivatorNodeRef],
  )
  const isSortable = column.isSortable !== false
  const keyHintTip = (isSortable ? 'Enter sorts, ' : '') + 'Shift+← → moves, M picks up to drag'
  const keyHints =
    (isSortable ? 'Enter or Space sorts. ' : '') +
    'Left or Right changes column; Home or End jumps to an edge. Shift plus Left or Right moves this column one place. Press M to pick up; arrows move it; M, Enter, or Space drops it; Escape cancels.'

  function onHeaderKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.target !== event.currentTarget || event.nativeEvent.isComposing) return
    if (event.key.toLowerCase() === 'm' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      listeners?.onKeyDown?.(event)
      return
    }
    if (event.key === 'Escape' && isDragging) {
      event.preventDefault()
      return
    }
    if (isDragging || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const direction = event.key === 'ArrowLeft' ? -1 : 1
      if (event.shiftKey) onMoveColumn(column.key, direction)
      else onNavigateColumn(column.key, direction)
      return
    }
    if (event.shiftKey) return
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      onNavigateColumn(column.key, event.key === 'Home' ? 'first' : 'last')
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (isSortable) onSort()
    }
  }

  return (
    <div
      ref={setHeaderRef}
      data-column-key={column.key}
      tabIndex={isFocusedColumn ? 0 : -1}
      aria-sort={
        !isSortable
          ? undefined
          : isSorted
            ? sortDirection === 'asc'
              ? 'ascending'
              : 'descending'
            : 'none'
      }
      className={
        'ledger-header-cell focus-ring-proxy' +
        (isDragging ? ' ledger-header-cell--dragging' : '') +
        (isOver ? ' ledger-header-cell--over' : '')
      }
      style={{
        ...columnStyle(column, widths, shouldFitColumns, endGutter),
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      role="columnheader"
      aria-label={column.label}
      aria-description={keyHints}
      data-tip={keyHintTip}
      aria-describedby={attributes['aria-describedby']}
      onFocus={onFocusColumn}
      onKeyDown={onHeaderKeyDown}
      onPointerDown={(event) => listeners?.onPointerDown?.(event)}
      onClick={isSortable ? onSort : undefined}
    >
      {!isFirst && (
        <span
          role="separator"
          aria-label={'Resize ' + column.label}
          aria-orientation="vertical"
          className="ledger-resize-grip"
          onPointerDown={(event) => onResize(event, column)}
          onClick={(event) => event.stopPropagation()}
        >
          <span />
        </span>
      )}
      <span className="ledger-header-label">
        <span className="ledger-header-label__text">
          <SearchText text={column.label} />
        </span>
        {isSorted &&
          (sortDirection === 'asc' ? (
            <ChevronUp size={11} aria-hidden />
          ) : (
            <ChevronDown size={11} aria-hidden />
          ))}
      </span>
    </div>
  )
}

export function LedgerTable<Row>({
  columns,
  rowCount,
  rowAt,
  rowKey,
  onRowActivate,
  rowDisclosure,
  gutters,
  shouldFitColumns = false,
  onFittedColumnsChange,
  navigationInputRef,
  selectedRowKey = null,
  sort: controlledSort,
  onSortChange,
  initialSort = null,
  columnOrder: controlledOrder,
  onColumnOrderChange,
  columnWidths: controlledWidths,
  onColumnWidthsChange,
  isVirtualized = true,
  insertedLine,
  isDense = false,
  hasColumnHeaders = true,
  viewportWidth,
  rowKind,
  renderHeading,
  emptyState,
  label = 'Ledger table',
  hoverCard,
  isNestedRow,
  isSortedExternally = false,
  onNearEnd,
}: LedgerTableProps<Row> &
  LedgerRowInteraction<Row> &
  LedgerHeadings<Row> &
  LedgerBody): JSX.Element {
  const [uncontrolledSort, setUncontrolledSort] = useState<LedgerSort | null>(initialSort)
  const [uncontrolledOrder, setUncontrolledOrder] = useState(() =>
    columns.map((column) => column.key),
  )
  const [uncontrolledWidths, setUncontrolledWidths] = useState<Record<string, number>>({})
  const [expandedHeadingKeys, setExpandedHeadingKeys] = useState<ReadonlySet<string | number>>(
    () => new Set(),
  )
  const [windowWidth, setWindowWidth] = useState(() => window.innerWidth)
  const [tableWidth, setTableWidth] = useState(0)
  const tableRef = useRef<HTMLDivElement>(null)
  const [focusedIndex, setFocusedIndex] = useState(0)
  const [currentFocusedRowKey, setCurrentFocusedRowKey] = useState<string | number | null>(null)
  const [visibleRowRange, setVisibleRowRange] = useState<{ start: number; stop: number } | null>(
    null,
  )
  const [headerAnnouncement, setHeaderAnnouncement] = useState('')
  const bodyId = useId()
  const headerRowRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<ListImperativeAPI>(null)
  const pendingFocusIndex = useRef<number | null>(null)
  const sort = controlledSort === undefined ? uncontrolledSort : controlledSort
  const order = useMemo(
    () => resolvedColumnOrder(controlledOrder ?? uncontrolledOrder, columns),
    [controlledOrder, uncontrolledOrder, columns],
  )
  const requestedWidths = controlledWidths ?? uncontrolledWidths
  const orderedColumns = useMemo(
    () => order.flatMap((key) => columns.find((column) => column.key === key) ?? []),
    [order, columns],
  )
  const responsiveColumns = useMemo(
    () => resolvedLedgerColumns(orderedColumns, viewportWidth ?? windowWidth),
    [orderedColumns, viewportWidth, windowWidth],
  )
  const fittedColumns = useMemo(
    () =>
      shouldFitColumns
        ? fittedLedgerColumns(
            responsiveColumns,
            tableWidth,
            (gutters?.startPx ?? 0) + (gutters?.endPx ?? 0),
            requestedWidths,
          )
        : {
            layout: 'full' as const,
            columns: responsiveColumns,
            stackedColumns: [],
            widths: requestedWidths,
          },
    [
      shouldFitColumns,
      responsiveColumns,
      tableWidth,
      gutters?.startPx,
      gutters?.endPx,
      requestedWidths,
    ],
  )
  useLayoutEffect(() => {
    onFittedColumnsChange?.(fittedColumns)
  }, [fittedColumns, onFittedColumnsChange])
  const { columns: visibleColumns, widths } = fittedColumns
  const visibleColumnKeys = useMemo(
    () => visibleColumns.map((column) => column.key),
    [visibleColumns],
  )
  const announcements = useMemo(() => headerDragAnnouncements(visibleColumns), [visibleColumns])
  const rows = useMemo(
    () => Array.from({ length: rowCount }, (_, index) => rowAt(index)),
    [rowCount, rowAt],
  )
  const allSortedRows = useMemo(
    () => (isSortedExternally ? rows : sortedLedgerRows(rows, columns, sort, rowKind)),
    [rows, columns, sort, rowKind, isSortedExternally],
  )
  const sortedRows = useMemo(
    () =>
      rowKind
        ? visibleLedgerRows(allSortedRows, rowKind, rowKey, expandedHeadingKeys)
        : allSortedRows,
    [allSortedRows, rowKind, rowKey, expandedHeadingKeys],
  )
  const navigableRowIndices = useMemo(
    () =>
      sortedRows.flatMap((row, index) => {
        const kind = rowKind?.(row) ?? 'row'
        return kind === 'row' || kind === 'collapsibleHeading' ? [index] : []
      }),
    [sortedRows, rowKind],
  )
  const navigableRowKeys = navigableRowIndices.map((index) => rowKey(sortedRows[index]))
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: {
        start: ['KeyM'],
        end: ['KeyM', 'Enter', 'Space'],
        cancel: ['Escape'],
      },
    }),
  )

  useEffect(() => {
    if (viewportWidth !== undefined) return
    const resize = (): void => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [viewportWidth])

  useLayoutEffect(() => {
    if (!shouldFitColumns || !tableRef.current) return
    const table = tableRef.current
    function measureTable(): void {
      const style = getComputedStyle(table)
      const horizontalInsets = [
        style.paddingLeft,
        style.paddingRight,
        style.borderLeftWidth,
        style.borderRightWidth,
      ].reduce((sum, value) => sum + (parseFloat(value) || 0), 0)
      setTableWidth(table.getBoundingClientRect().width - horizontalInsets)
    }
    measureTable()
    const observer = new ResizeObserver(measureTable)
    observer.observe(table)
    return () => observer.disconnect()
  }, [shouldFitColumns])

  const focusRow = useCallback(
    (index: number): void => {
      const nextIndex = Math.max(0, Math.min(sortedRows.length - 1, index))
      if (!sortedRows.length) return
      pendingFocusIndex.current = nextIndex
      setFocusedIndex(nextIndex)
      listRef.current?.scrollToRow({ index: nextIndex, align: 'auto', behavior: 'instant' })
      const rowElement = document.getElementById(`${bodyId}-row-${nextIndex}`)
      rowElement?.scrollIntoView?.({ block: 'nearest' })
      rowElement?.focus()
      if (document.activeElement === rowElement) pendingFocusIndex.current = null
    },
    [sortedRows.length, bodyId],
  )
  const rowGroup = useRovingGroup({
    keys: navigableRowKeys,
    preferredKey: selectedRowKey,
    direction: 'vertical',
    focusItem: (key) => {
      const index = navigableRowIndices.find((candidate) => rowKey(sortedRows[candidate]) === key)
      if (index !== undefined) focusRow(index)
    },
  })
  const headerGroup = useRovingGroup({
    keys: visibleColumnKeys,
    direction: 'horizontal',
    focusItem: focusColumn,
  })
  const currentRowKey =
    currentFocusedRowKey !== null && navigableRowKeys.includes(currentFocusedRowKey)
      ? currentFocusedRowKey
      : rowGroup.tabStopKey
  const activeRowIndex = navigableRowIndices.find(
    (index) => rowKey(sortedRows[index]) === currentRowKey,
  )
  const renderedActiveRowIndex =
    activeRowIndex !== undefined &&
    (!isVirtualized ||
      (visibleRowRange !== null &&
        activeRowIndex >= visibleRowRange.start &&
        activeRowIndex <= visibleRowRange.stop))
      ? activeRowIndex
      : navigableRowIndices.find(
          (index) =>
            visibleRowRange !== null &&
            index >= visibleRowRange.start &&
            index <= visibleRowRange.stop,
        )
  const tabStopIndex = renderedActiveRowIndex ?? null
  const standInIndex = activeRowIndex === tabStopIndex ? null : tabStopIndex

  useEffect(() => {
    const input = navigationInputRef?.current
    if (!input) return
    if (sortedRows.length === 0) input.removeAttribute('aria-controls')
    else input.setAttribute('aria-controls', bodyId)
    return () => {
      input.removeAttribute('aria-controls')
    }
  }, [navigationInputRef, bodyId, sortedRows.length])

  useEffect(() => {
    const input = navigationInputRef?.current
    if (!input) return
    function navigateFromInput(event: globalThis.KeyboardEvent): void {
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      if (navigableRowIndices.length === 0) return
      event.preventDefault()
      event.stopPropagation()
      const nextIndex =
        event.key === 'ArrowUp'
          ? navigableRowIndices[navigableRowIndices.length - 1]
          : navigableRowIndices[0]
      rowGroup.focusKey(rowKey(sortedRows[nextIndex]))
      if (nextIndex === navigableRowIndices[navigableRowIndices.length - 1]) onNearEnd?.()
    }
    input.addEventListener('keydown', navigateFromInput)
    return () => input.removeEventListener('keydown', navigateFromInput)
  }, [navigationInputRef, sortedRows, navigableRowIndices, rowKey, onNearEnd, rowGroup])

  useEffect(() => {
    const index = pendingFocusIndex.current
    if (index === null) return
    const rowElement = document.getElementById(`${bodyId}-row-${index}`)
    if (rowElement) {
      rowElement.focus()
      pendingFocusIndex.current = null
    }
  }, [focusedIndex, sortedRows, bodyId])

  function onRowKeyDown(event: KeyboardEvent<HTMLDivElement>, index: number): void {
    if (
      event.target !== event.currentTarget ||
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return
    if (event.key === 'Escape') return
    const pageSize = Math.max(
      1,
      Math.floor((document.getElementById(bodyId)?.clientHeight ?? 0) / (isDense ? 30 : 32)),
    )
    if (rowGroup.moveFocus(rowKey(sortedRows[index]), event.key, pageSize)) {
      event.preventDefault()
      const lastRow = sortedRows[navigableRowIndices[navigableRowIndices.length - 1]]
      if (
        lastRow &&
        (pendingFocusIndex.current === navigableRowIndices[navigableRowIndices.length - 1] ||
          document.activeElement?.getAttribute('data-row-key') === String(rowKey(lastRow))) &&
        (event.key === 'End' || event.key === 'ArrowDown' || event.key === 'PageDown')
      ) {
        onNearEnd?.()
      }
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const row = sortedRows[index]
      if (rowKind?.(row) === 'collapsibleHeading') toggleHeading(rowKey(row))
      else if (rowDisclosure) rowDisclosure(row)?.onToggle()
      else onRowActivate?.(row, 'keyboard')
    }
  }

  function clearFocusedRowOnBodyBlur(event: FocusEvent<HTMLDivElement>): void {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null))
      setCurrentFocusedRowKey(null)
  }

  function toggleHeading(key: string | number): void {
    setExpandedHeadingKeys((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function sortBy(column: LedgerColumn<Row>): void {
    const nextSort = nextLedgerSort(sort, column)
    if (onSortChange) onSortChange(nextSort)
    else setUncontrolledSort(nextSort)
  }

  function reorderColumns(event: DragEndEvent): void {
    if (!event.over || event.active.id === event.over.id) return
    const nextOrder = reorderedColumnKeys(order, String(event.active.id), String(event.over.id))
    if (onColumnOrderChange) onColumnOrderChange(nextOrder)
    else setUncontrolledOrder(nextOrder)
  }

  function focusColumn(key: string): void {
    const header = Array.from(
      headerRowRef.current?.querySelectorAll<HTMLElement>('.ledger-header-cell') ?? [],
    ).find((candidate) => candidate.dataset.columnKey === key)
    header?.focus()
  }

  function navigateColumn(key: string, direction: -1 | 1 | 'first' | 'last'): void {
    const pressedKey =
      direction === 'first'
        ? 'Home'
        : direction === 'last'
          ? 'End'
          : direction === -1
            ? 'ArrowLeft'
            : 'ArrowRight'
    headerGroup.moveFocus(key, pressedKey)
  }

  function moveColumn(key: string, direction: -1 | 1): void {
    const currentIndex = visibleColumns.findIndex((column) => column.key === key)
    const nextColumn = visibleColumns[currentIndex + direction]
    if (!nextColumn) return
    const nextOrder = reorderedColumnKeys(order, key, nextColumn.key)
    if (onColumnOrderChange) onColumnOrderChange(nextOrder)
    else setUncontrolledOrder(nextOrder)
    setHeaderAnnouncement(
      movedColumnAnnouncement(
        visibleColumns[currentIndex].label,
        currentIndex + direction + 1,
        visibleColumns.length,
      ),
    )
  }

  function resizeColumn(event: PointerEvent<HTMLSpanElement>, column: LedgerColumn<Row>): void {
    if (!event.isPrimary || event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const columnIndex = visibleColumns.findIndex((candidate) => candidate.key === column.key)
    const previousColumn = visibleColumns[columnIndex - 1]
    if (!previousColumn) return
    const startX = event.clientX
    const pointerId = event.pointerId
    event.currentTarget.setPointerCapture?.(pointerId)
    const currentElement = event.currentTarget.closest<HTMLElement>('.ledger-header-cell')
    const previousElement = currentElement?.previousElementSibling as HTMLElement | null
    const leftWidth =
      previousElement?.getBoundingClientRect().width ||
      widths[previousColumn.key] ||
      previousColumn.width ||
      previousColumn.minWidth
    const measuredRightWidth = currentElement?.getBoundingClientRect().width
    const rightWidth =
      (measuredRightWidth
        ? measuredRightWidth -
          (columnIndex === visibleColumns.length - 1 ? (gutters?.endPx ?? 0) : 0)
        : 0) ||
      widths[column.key] ||
      column.width ||
      column.minWidth
    function move(pointer: globalThis.PointerEvent): void {
      if (pointer.pointerId !== pointerId) return
      const resized = resizedDividerWidths(
        leftWidth,
        rightWidth,
        previousColumn.minWidth,
        column.minWidth,
        pointer.clientX - startX,
      )
      const nextWidths = {
        ...requestedWidths,
        ...(previousColumn.isFlexible ? {} : { [previousColumn.key]: resized.left }),
        ...(column.isFlexible ? {} : { [column.key]: resized.right }),
      }
      if (onColumnWidthsChange) onColumnWidthsChange(nextWidths)
      else setUncontrolledWidths(nextWidths)
    }
    function stop(pointer: globalThis.PointerEvent): void {
      if (pointer.pointerId !== pointerId) return
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  const rowProps: LedgerRowProps<Row> = {
    rows: sortedRows,
    fittedColumns,
    visibleColumnKeys,
    rowKey,
    onRowActivate,
    rowDisclosure,
    gutters,
    shouldFitColumns,
    onRowKeyDown,
    onFocusedIndexChange: (index) => {
      const key = rowKey(sortedRows[index])
      setCurrentFocusedRowKey(key)
      rowGroup.rememberFocus(key)
      setFocusedIndex(index)
    },
    tabStopIndex,
    onTabStopFocus: (index) => {
      if (
        index !== standInIndex ||
        activeRowIndex === undefined ||
        pendingFocusIndex.current === index
      )
        return false
      rowGroup.focusKey(rowKey(sortedRows[activeRowIndex]))
      return true
    },
    bodyId,
    selectedRowKey,
    rowKind,
    renderHeading,
    expandedHeadingKeys,
    onToggleHeading: toggleHeading,
    hoverCard,
    isNestedRow,
  }
  const rowHeight = isDense ? 30 : 32
  const virtualRowKey = useCallback(
    (index: number) => rowKey(sortedRows[index]),
    [rowKey, sortedRows],
  )

  function plainBodyLines(): JSX.Element[] {
    const lines = sortedRows.map((row, index) => (
      <LedgerRow key={rowKey(row)} index={index} {...rowProps} />
    ))
    if (insertedLine)
      lines.splice(
        insertedLine.afterRowCount,
        0,
        <div key="ledger-inserted-line" role="row" className="ledger-inserted-line">
          <div role="cell">{insertedLine.content}</div>
        </div>,
      )
    return lines
  }

  return (
    <div
      ref={tableRef}
      role="table"
      data-column-layout={shouldFitColumns ? fittedColumns.layout : undefined}
      aria-label={label}
      className={
        'ledger-table' +
        (isDense ? ' ledger-table--dense' : '') +
        (gutters ? ' ledger-table--gutters' : '') +
        (rowDisclosure ? ' ledger-table--disclosures' : '') +
        (insertedLine ? ' ledger-table--inserted-line' : '')
      }
    >
      {hasColumnHeaders && (
        <DndContext
          sensors={sensors}
          onDragStart={() => setHeaderAnnouncement('')}
          onDragEnd={reorderColumns}
          accessibility={{
            announcements,
            screenReaderInstructions: {
              draggable:
                'Press M to pick up a column. Use Left and Right to move it. Press M, Enter, or Space to drop, or Escape to cancel.',
            },
          }}
        >
          <SortableContext items={visibleColumnKeys} strategy={horizontalListSortingStrategy}>
            <div role="rowgroup" className="ledger-head">
              <div ref={headerRowRef} role="row" className="ledger-header-row">
                {gutters && <span aria-hidden style={{ flex: `0 0 ${gutters.startPx}px` }} />}
                {visibleColumns.map((column, index) => (
                  <HeaderCell
                    key={column.key}
                    column={column}
                    widths={widths}
                    isFirst={index === 0}
                    endGutter={index === visibleColumns.length - 1 ? (gutters?.endPx ?? 0) : 0}
                    shouldFitColumns={shouldFitColumns}
                    isSorted={sort?.key === column.key}
                    isFocusedColumn={column.key === headerGroup.tabStopKey}
                    sortDirection={sort?.key === column.key ? sort.direction : null}
                    onSort={() => sortBy(column)}
                    onFocusColumn={() => headerGroup.rememberFocus(column.key)}
                    onNavigateColumn={navigateColumn}
                    onMoveColumn={moveColumn}
                    onResize={resizeColumn}
                  />
                ))}
              </div>
            </div>
          </SortableContext>
        </DndContext>
      )}
      {hasColumnHeaders && (
        <div
          role="status"
          aria-live="polite"
          className="sr-only"
          data-testid="ledger-header-announcement"
        >
          {headerAnnouncement}
        </div>
      )}
      {sortedRows.length === 0 ? (
        <div className="ledger-empty">{emptyState}</div>
      ) : isVirtualized ? (
        <div className="ledger-body-wrap">
          <List
            role="rowgroup"
            id={bodyId}
            onBlurCapture={clearFocusedRowOnBodyBlur}
            rowComponent={VirtualLedgerRow<Row>}
            rowCount={sortedRows.length}
            rowHeight={rowHeight}
            rowProps={rowProps}
            rowKey={virtualRowKey}
            listRef={listRef}
            className="ledger-body"
            style={{ height: '100%' }}
            onRowsRendered={(visibleRows) => {
              setVisibleRowRange((previous) =>
                previous?.start === visibleRows.startIndex &&
                previous.stop === visibleRows.stopIndex
                  ? previous
                  : { start: visibleRows.startIndex, stop: visibleRows.stopIndex },
              )
              if (sortedRows.length - visibleRows.stopIndex <= 32) onNearEnd?.()
              const index = pendingFocusIndex.current
              if (index !== null) {
                const rowElement = document.getElementById(`${bodyId}-row-${index}`)
                if (rowElement) {
                  rowElement.focus()
                  pendingFocusIndex.current = null
                }
              }
            }}
          />
        </div>
      ) : (
        <div
          role="rowgroup"
          id={bodyId}
          className="ledger-plain-body"
          onBlurCapture={clearFocusedRowOnBodyBlur}
        >
          {plainBodyLines()}
        </div>
      )}
    </div>
  )
}
