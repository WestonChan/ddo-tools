import { describe, expect, it } from 'vitest'
import {
  nextLedgerSort,
  reorderedColumnKeys,
  resolvedColumnOrder,
  resizedDividerWidths,
  sortedLedgerRows,
  resolvedLedgerColumns,
  fittedLedgerColumns,
} from './ledgerModel'
import type { LedgerColumn } from './ledgerModel'

const rows = [
  { name: 'Belt', ml: 4 },
  { name: 'Back', ml: 20 },
  { name: 'Body', ml: null },
]
const columns: LedgerColumn<(typeof rows)[number]>[] = [
  {
    key: 'name',
    label: 'Name',
    isFlexible: true,
    minWidth: 120,
    sortValue: (row) => row.name,
    render: (row) => row.name,
  },
  {
    key: 'ml',
    label: 'ML',
    width: 44,
    minWidth: 40,
    defaultSortDirection: 'desc',
    sortValue: (row) => row.ml,
    render: (row) => row.ml ?? '—',
  },
  {
    key: 'pack',
    label: 'Pack',
    width: 168,
    minWidth: 80,
    hiddenBelowPx: 600,
    sortValue: (row) => row.name,
    render: () => 'Pack',
  },
]

describe('ledger model', () => {
  it('starts ML descending, text ascending, and flips repeated header clicks', () => {
    const first = nextLedgerSort(null, columns[1])
    expect(first).toEqual({ key: 'ml', direction: 'desc' })
    expect(sortedLedgerRows(rows, columns, first).map((row) => row.ml)).toEqual([20, 4, null])
    expect(nextLedgerSort(first, columns[1])).toEqual({ key: 'ml', direction: 'asc' })
    expect(nextLedgerSort(first, columns[0])).toEqual({ key: 'name', direction: 'asc' })
  })

  it('keeps headings and subheadings in place while sorting rows inside each group', () => {
    const groupedRows = [
      { name: 'Set', ml: null, kind: 'heading' },
      { name: '2 pieces', ml: null, kind: 'subheading' },
      { name: 'Low', ml: 4, kind: 'row' },
      { name: 'High', ml: 20, kind: 'row' },
      { name: '5 pieces', ml: null, kind: 'subheading' },
      { name: 'Last', ml: 12, kind: 'row' },
    ] as const
    expect(
      sortedLedgerRows(
        [...groupedRows],
        columns,
        { key: 'ml', direction: 'desc' },
        (row) => row.kind,
      ).map((row) => row.name),
    ).toEqual(['Set', '2 pieces', 'High', 'Low', '5 pieces', 'Last'])
  })

  it('moves headers and clamps widths without dropping responsive columns permanently', () => {
    expect(reorderedColumnKeys(['name', 'ml', 'pack'], 'pack', 'ml')).toEqual([
      'name',
      'pack',
      'ml',
    ])
    expect(reorderedColumnKeys(['name', 'ml', 'pack'], 'ml', 'pack')).toEqual([
      'name',
      'pack',
      'ml',
    ])
    expect(resizedDividerWidths(180, 44, 120, 40, 100)).toEqual({ left: 184, right: 40 })
    expect(resizedDividerWidths(180, 44, 120, 40, -100)).toEqual({ left: 120, right: 104 })
    expect(resolvedLedgerColumns(columns, 375).map((column) => column.key)).toEqual(['name', 'ml'])
    expect(resolvedLedgerColumns(columns, 800).map((column) => column.key)).toEqual([
      'name',
      'ml',
      'pack',
    ])
  })

  it('uses the viewport only for visibility and preserves compact declarations', () => {
    const responsiveColumns = columns.map((column) =>
      column.key === 'name' ? column : { ...column, compact: { minWidth: 24, width: 32 } },
    )

    for (const viewportWidth of [480, 800, 375, 479, 480]) {
      const visibleColumns = resolvedLedgerColumns(responsiveColumns, viewportWidth)
      expect(visibleColumns.map((column) => column.key)).toEqual(
        viewportWidth < 600 ? ['name', 'ml'] : ['name', 'ml', 'pack'],
      )
      expect(visibleColumns[0]).toBe(responsiveColumns[0])
      expect(visibleColumns[1]).toBe(responsiveColumns[1])
      expect(responsiveColumns[1]).toMatchObject({ minWidth: 40, width: 44 })
    }
    expect(resolvedLedgerColumns([], 375)).toEqual([])
  })

  it('uses the compact minimum when the compact size omits a declared width', () => {
    const responsiveColumns = [{ ...columns[1], compact: { minWidth: 24 } }]
    expect(fittedLedgerColumns(responsiveColumns, 24, 0).columns[0]).toEqual({
      ...responsiveColumns[0],
      minWidth: 24,
      width: undefined,
    })
  })
})

describe('resolvedColumnOrder', () => {
  it('passes through an order that is a permutation of the column keys', () => {
    expect(resolvedColumnOrder(['pack', 'name', 'ml'], columns)).toEqual(['pack', 'name', 'ml'])
  })

  it.each([
    ['an unknown key', ['name', 'ml', 'gone']],
    ['a missing key', ['name', 'ml']],
    ['a duplicate key', ['name', 'ml', 'ml']],
    ['an empty order', []],
    ['an extra key', ['name', 'ml', 'pack', 'gone']],
  ])('gives declaration order for %s', (_, order) => {
    expect(resolvedColumnOrder(order, columns)).toEqual(['name', 'ml', 'pack'])
  })
})

describe('columns fitted to their table', () => {
  const fittingColumns: LedgerColumn<(typeof rows)[number]>[] = [
    { ...columns[0], isPrimary: true, compact: { minWidth: 120 }, stacked: { minWidth: 96 } },
    {
      ...columns[2],
      key: 'type',
      width: 120,
      minWidth: 120,
      compact: { minWidth: 90, width: 90 },
      stacked: { render: columns[2].render },
    },
    { ...columns[1], key: 'value', width: 96, minWidth: 96, compact: { minWidth: 58, width: 58 } },
  ]

  it.each([
    [416, 'full', [120, 120, 96]],
    [415, 'compact', [120, 90, 58]],
    [348, 'compact', [120, 90, 58]],
    [347, 'stacked', [96, 58]],
    [234, 'stacked', [96, 58]],
  ] as const)('uses the widest fitting layout at %ipx', (width, layout, minimums) => {
    const fitted = fittedLedgerColumns(fittingColumns, width, 80)
    expect(fitted.layout).toBe(layout)
    expect(fitted.columns.map((column) => column.minWidth)).toEqual(minimums)
    expect(fitted.stackedColumns.map((column) => column.key)).toEqual(
      layout === 'stacked' ? ['type'] : [],
    )
  })

  it('keeps every fitted width whole without overflowing any supported table width', () => {
    const wide = fittedLedgerColumns(fittingColumns, 700, 80)
    const type = resizedDividerWidths(wide.widths.name, wide.widths.type, 120, 120, -180)
    const value = resizedDividerWidths(type.left, wide.widths.value, 120, 96, -100)
    const requestedWidths = { type: type.right, value: value.right }
    for (const widths of [{}, requestedWidths]) {
      for (let width = 234; width <= 700; width += 0.5) {
        const fitted = fittedLedgerColumns(fittingColumns, width, 80, widths)
        const columnWidths = fitted.columns.map((column) => fitted.widths[column.key])
        expect(columnWidths.every(Number.isInteger), String(width)).toBe(true)
        expect(columnWidths.reduce((sum, value) => sum + value, 80)).toBe(Math.floor(width))
        for (const column of fitted.columns)
          expect(fitted.widths[column.key]).toBeGreaterThanOrEqual(column.minWidth)
      }
    }
    expect(fittedLedgerColumns(fittingColumns, 700, 80, requestedWidths).widths).toEqual({
      name: value.left,
      type: type.right,
      value: value.right,
    })
  })

  it('uses the full layout before measurement and retains dragged widths', () => {
    expect(fittedLedgerColumns(fittingColumns, 0, 80).layout).toBe('full')
    const fitted = fittedLedgerColumns(fittingColumns, 480, 80, { type: 140, value: 110 })
    expect(fitted.widths).toEqual({ name: 150, type: 140, value: 110 })
  })
})
