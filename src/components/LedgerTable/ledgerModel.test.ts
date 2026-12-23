import { describe, expect, it } from 'vitest'
import {
  nextLedgerSort,
  reorderedColumnKeys,
  resolvedColumnOrder,
  resizedDividerWidths,
  sortedLedgerRows,
  resolvedLedgerColumns,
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

  it('resolves compact sizes below their breakpoint while preserving visibility and declarations', () => {
    const responsiveColumns = columns.map((column) =>
      column.key === 'name'
        ? column
        : { ...column, compact: { belowPx: 480, minWidth: 24, width: 32 } },
    )

    for (const viewportWidth of [480, 800, 375, 479, 480]) {
      const visibleColumns = resolvedLedgerColumns(responsiveColumns, viewportWidth)
      expect(visibleColumns.map((column) => column.key)).toEqual(
        viewportWidth < 600 ? ['name', 'ml'] : ['name', 'ml', 'pack'],
      )
      expect(visibleColumns[0]).toBe(responsiveColumns[0])
      expect(visibleColumns[1]).toEqual({
        ...responsiveColumns[1],
        minWidth: viewportWidth < 480 ? 24 : 40,
        width: viewportWidth < 480 ? 32 : 44,
      })
      expect(responsiveColumns[1]).toMatchObject({ minWidth: 40, width: 44 })
    }
    expect(resolvedLedgerColumns([], 375)).toEqual([])
  })

  it('uses the compact minimum when the compact size omits a declared width', () => {
    const responsiveColumns = [{ ...columns[1], compact: { belowPx: 480, minWidth: 24 } }]
    expect(resolvedLedgerColumns(responsiveColumns, 375)[0]).toEqual({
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
