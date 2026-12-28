import type { ReactNode } from 'react'
import { arrayMove } from '@dnd-kit/sortable'
import type { HoverCardAnchor, HoverCardPointerProps } from '../HoverCard'

export interface LedgerColumn<Row> {
  key: string
  label: string
  width?: number
  isFlexible?: boolean
  isPrimary?: boolean
  minWidth: number
  compact?: { minWidth: number; width?: number }
  stacked?: { render: (row: Row) => ReactNode } | { minWidth: number; width?: number }
  align?: 'left' | 'right' | 'center'
  isMonospaced?: boolean
  hiddenBelowPx?: number
  defaultSortDirection?: 'asc' | 'desc'
  isSortable?: boolean
  sortValue: (row: Row) => string | number | boolean | null
  render: (row: Row, cell?: LedgerCell) => ReactNode
}

export interface LedgerCell {
  visibleColumnKeys?: readonly string[]
  isExpanded?: boolean
  nameProps?: HoverCardAnchor['nameProps'] | HoverCardPointerProps
}

export interface LedgerSort {
  key: string
  direction: 'asc' | 'desc'
}

export type LedgerRowKind = 'row' | 'heading' | 'subheading' | 'collapsibleHeading'

const textCollator = new Intl.Collator(undefined, { sensitivity: 'base' })

export function nextLedgerSort<Row>(
  current: LedgerSort | null,
  column: LedgerColumn<Row>,
): LedgerSort {
  return {
    key: column.key,
    direction:
      current?.key === column.key
        ? current.direction === 'asc'
          ? 'desc'
          : 'asc'
        : (column.defaultSortDirection ?? 'asc'),
  }
}

export function sortedLedgerRows<Row>(
  rows: Row[],
  columns: LedgerColumn<Row>[],
  sort: LedgerSort | null,
  rowKind?: (row: Row) => LedgerRowKind,
): Row[] {
  const column = columns.find((candidate) => candidate.key === sort?.key)
  if (!column || !sort) return rows
  const direction = sort.direction === 'asc' ? 1 : -1
  function compare(left: Row, right: Row): number {
    const leftValue = column!.sortValue(left)
    const rightValue = column!.sortValue(right)
    if (leftValue === null) return rightValue === null ? 0 : 1
    if (rightValue === null) return -1
    if (typeof leftValue === 'number' && typeof rightValue === 'number') {
      return (leftValue - rightValue) * direction
    }
    return textCollator.compare(String(leftValue), String(rightValue)) * direction
  }
  if (!rowKind) return [...rows].sort(compare)
  const sortedRows: Row[] = []
  let segment: Row[] = []
  for (const row of rows) {
    if (rowKind(row) !== 'row') {
      sortedRows.push(...segment.sort(compare), row)
      segment = []
    } else segment.push(row)
  }
  return sortedRows.concat(segment.sort(compare))
}

export function visibleLedgerRows<Row>(
  rows: Row[],
  rowKind: (row: Row) => LedgerRowKind,
  rowKey: (row: Row) => string | number,
  expandedHeadingKeys: ReadonlySet<string | number>,
): Row[] {
  let isCollapsed = false
  return rows.filter((row) => {
    const kind = rowKind(row)
    if (kind === 'heading' || kind === 'collapsibleHeading') {
      isCollapsed = kind === 'collapsibleHeading' && !expandedHeadingKeys.has(rowKey(row))
      return true
    }
    return !isCollapsed
  })
}

export function resolvedColumnOrder<Row>(order: string[], columns: LedgerColumn<Row>[]): string[] {
  const columnKeys = columns.map((column) => column.key)
  const isPermutation =
    order.length === columnKeys.length &&
    new Set(order).size === order.length &&
    order.every((key) => columnKeys.includes(key))
  return isPermutation ? order : columnKeys
}

export function reorderedColumnKeys(keys: string[], activeKey: string, overKey: string): string[] {
  if (!keys.includes(activeKey) || !keys.includes(overKey)) return keys
  return arrayMove(keys, keys.indexOf(activeKey), keys.indexOf(overKey))
}

export function resizedDividerWidths(
  left: number,
  right: number,
  leftMinimum: number,
  rightMinimum: number,
  delta: number,
): { left: number; right: number } {
  const clampedDelta = Math.max(leftMinimum - left, Math.min(right - rightMinimum, delta))
  return { left: Math.round(left + clampedDelta), right: Math.round(right - clampedDelta) }
}

export function resolvedLedgerColumns<Row>(
  columns: LedgerColumn<Row>[],
  viewportWidth: number,
): LedgerColumn<Row>[] {
  return columns.filter((column) => !column.hiddenBelowPx || viewportWidth >= column.hiddenBelowPx)
}

export interface FittedLedgerColumns<Row> {
  layout: 'full' | 'compact' | 'stacked'
  columns: LedgerColumn<Row>[]
  stackedColumns: LedgerColumn<Row>[]
  widths: Record<string, number>
}

export function fittedLedgerColumns<Row>(
  columns: LedgerColumn<Row>[],
  tableWidth: number,
  gutterWidth: number,
  widths: Record<string, number> = {},
): FittedLedgerColumns<Row> {
  if (tableWidth <= 0) return { layout: 'full', columns, stackedColumns: [], widths }
  const availableWidth = Math.floor(tableWidth - gutterWidth)
  for (const layout of ['full', 'compact', 'stacked'] as const) {
    const stackedColumns =
      layout === 'stacked' && columns.some((column) => column.isPrimary)
        ? columns.filter((column) => column.stacked && 'render' in column.stacked)
        : []
    const visibleColumns = columns
      .filter((column) => !stackedColumns.includes(column))
      .map((column) => {
        const size =
          layout === 'full'
            ? undefined
            : layout === 'stacked' && column.stacked && 'minWidth' in column.stacked
              ? column.stacked
              : column.compact
        return size ? { ...column, minWidth: size.minWidth, width: size.width } : column
      })
    const layoutWidth = visibleColumns.reduce(
      (sum, column) =>
        sum + (column.isFlexible ? column.minWidth : Math.max(column.minWidth, column.width ?? 0)),
      0,
    )
    if (layoutWidth > availableWidth && layout !== 'stacked') continue

    const minimumWidth = visibleColumns.reduce((sum, column) => sum + column.minWidth, 0)
    let remainingWidth = Math.max(0, availableWidth - minimumWidth)
    const requestedExtras = visibleColumns.map(({ key, width, minWidth }) =>
      Math.max(0, Math.round(widths[key] ?? width ?? minWidth) - minWidth),
    )
    let remainingRequest = requestedExtras.reduce((sum, extra) => sum + extra, 0)
    const fittedWidths: Record<string, number> = {}
    visibleColumns.forEach(({ key, minWidth }, index) => {
      const extra = requestedExtras[index]
      const share =
        remainingRequest > remainingWidth
          ? Math.round((extra * remainingWidth) / remainingRequest)
          : extra
      fittedWidths[key] = minWidth + share
      remainingWidth -= share
      remainingRequest -= extra
    })

    const flexibleColumns = visibleColumns.filter((column) => column.isFlexible)
    flexibleColumns.forEach((column, index) => {
      const share = Math.floor(remainingWidth / (flexibleColumns.length - index))
      fittedWidths[column.key] += share
      remainingWidth -= share
    })
    return { layout, columns: visibleColumns, stackedColumns, widths: fittedWidths }
  }
  return { layout: 'full', columns, stackedColumns: [], widths }
}
