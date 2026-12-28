import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useRef, type ComponentProps } from 'react'
import { LedgerTable } from './LedgerTable'
import { createHoverCard, HoverCardProvider } from '../HoverCard'
import type { LedgerColumn } from './ledgerModel'
import { DETAIL_LINE_PROPERTIES } from '..'
import { tapPinKey } from '../../test/tapPinKey'

const ledgerStyles = readFileSync('src/components/LedgerTable/LedgerTable.css', 'utf8')
const globalStyles = readFileSync('src/index.css', 'utf8')

const rows = [
  { id: 1, name: 'Belt', ml: 4 },
  { id: 2, name: 'Back', ml: 20 },
  { id: 3, name: 'Body', ml: 12 },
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
    isMonospaced: true,
    defaultSortDirection: 'desc',
    sortValue: (row) => row.ml,
    render: (row) => row.ml,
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

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('LedgerTable', () => {
  it('lists the keys of a header in its hint, without Enter where the column cannot be sorted', () => {
    render(
      <LedgerTable
        columns={[columns[0], { ...columns[1], isSortable: false }]}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => String(row.id)}
        label="Items"
        onRowActivate={() => {}}
      />,
    )
    const hints = screen.getAllByRole('columnheader').map((header) => header.dataset.tip)
    expect(hints).toEqual([
      'Enter sorts, Shift+← → moves, M picks up to drag',
      'Shift+← → moves, M picks up to drag',
    ])
  })
  it('rejects combining a universal row action with per-row disclosures', () => {
    const conflictingProps = {
      columns: [],
      rowCount: 0,
      rowAt: () => null,
      rowKey: () => '',
      onRowActivate: () => {},
      rowDisclosure: () => null,
    }
    // @ts-expect-error Row activation and disclosure are mutually exclusive.
    const invalidProps: ComponentProps<typeof LedgerTable> = conflictingProps
    expect(invalidProps).toBe(conflictingProps)
  })

  it('requires rowKind and renderHeading together', () => {
    const props = {
      columns: [],
      rowCount: 0,
      rowAt: () => null,
      rowKey: () => '',
      rowDisclosure: () => null,
    }
    const withoutRenderer = { ...props, rowKind: () => 'heading' as const }
    const withoutKind = { ...props, renderHeading: () => 'Heading' }
    // @ts-expect-error A row kind requires a heading renderer.
    const missingRenderer: ComponentProps<typeof LedgerTable> = withoutRenderer
    // @ts-expect-error A heading renderer requires a row kind.
    const missingKind: ComponentProps<typeof LedgerTable> = withoutKind
    expect(missingRenderer).toBe(withoutRenderer)
    expect(missingKind).toBe(withoutKind)
  })

  it('marks only the rows the caller nests', () => {
    const { container } = render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => String(row.id)}
        rowDisclosure={() => null}
        isNestedRow={(row) => row.id === 2}
        isVirtualized={false}
      />,
    )
    expect(
      [...container.querySelectorAll('.ledger-row--nested')].map((row) =>
        row.getAttribute('data-row-key'),
      ),
    ).toEqual(['2'])
  })

  it('fits to the table width and renders a stacked column once after headers move', () => {
    const bounds = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        return { width: this.classList.contains('ledger-table') ? 256.5 : 0 } as DOMRect
      })
    const fittingColumns = [
      { ...columns[0], isPrimary: true, stacked: { minWidth: 96 } },
      {
        ...columns[2],
        hiddenBelowPx: undefined,
        key: 'type',
        label: 'Type',
        width: 120,
        minWidth: 120,
        compact: { minWidth: 90, width: 90 },
        stacked: { render: columns[2].render },
      },
      { ...columns[1], width: 96, minWidth: 96, compact: { minWidth: 58, width: 58 } },
    ]
    try {
      const { container } = render(
        <div style={DETAIL_LINE_PROPERTIES}>
          <LedgerTable
            columns={fittingColumns}
            rowCount={rows.length}
            rowAt={(index) => rows[index]}
            rowKey={(row) => row.id}
            rowDisclosure={() => null}
            isVirtualized={false}
            gutters={{ startPx: 48, endPx: 32 }}
            shouldFitColumns
          />
        </div>,
      )
      expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
        'Name',
        'ML',
      ])
      expect(container.querySelectorAll('.ledger-stacked-cell')).toHaveLength(rows.length)
      expect(within(screen.getByRole('row', { name: /Belt/ })).getAllByText('Pack')).toHaveLength(1)
      fireEvent.keyDown(screen.getByRole('columnheader', { name: 'ML' }), {
        key: 'ArrowLeft',
        shiftKey: true,
      })
      const headers = screen.getAllByRole('columnheader')
      expect(headers.map((header) => header.textContent)).toEqual(['ML', 'Name'])
      expect(headers[0]).toHaveStyle({ flex: '0 0 58px' })
      expect(headers[1]).toHaveStyle({ flex: '0 0 150px' })
      expect(container.querySelector('.ledger-cell--primary')).toHaveStyle({ flex: '0 0 118px' })
      expect(container.querySelectorAll('.ledger-stacked-cell')).toHaveLength(rows.length)
    } finally {
      bounds.mockRestore()
    }
  })

  it('subtracts the heading end gutter before resizing its final column', () => {
    const changeWidths = vi.fn()
    render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={() => {}}
        isVirtualized={false}
        viewportWidth={800}
        gutters={{ startPx: 48, endPx: 32 }}
        onColumnWidthsChange={changeWidths}
      />,
    )
    const headers = screen.getAllByRole('columnheader')
    vi.spyOn(headers[1], 'getBoundingClientRect').mockReturnValue({ width: 44 } as DOMRect)
    vi.spyOn(headers[2], 'getBoundingClientRect').mockReturnValue({ width: 200 } as DOMRect)
    fireEvent.pointerDown(screen.getByRole('separator', { name: 'Resize Pack' }), {
      button: 0,
      pointerId: 1,
      isPrimary: true,
      clientX: 0,
    })
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 0 })
    fireEvent.pointerUp(window, { pointerId: 1 })
    expect(changeWidths).toHaveBeenLastCalledWith({ ml: 44, pack: 168 })
  })

  it.each([false, true])(
    'makes only disclosed rows actionable and keeps clearing separate with expanded=%s',
    async (isExpanded) => {
      const user = userEvent.setup()
      const toggle = vi.fn()
      const clear = vi.fn()
      render(
        <LedgerTable
          columns={columns}
          rowCount={rows.length}
          rowAt={(index) => rows[index]}
          rowKey={(row) => row.id}
          isVirtualized={false}
          gutters={{ startPx: 48, endPx: 32, renderStart: () => '◇' }}
          rowDisclosure={(row) =>
            row.id === 1
              ? {
                  isExpanded,
                  description: 'Opens a list of choices',
                  onToggle: toggle,
                  clear: { label: 'Clear Belt', onClear: clear },
                }
              : null
          }
        />,
      )
      const disclosed = screen.getByRole('row', { name: /Belt/ })
      const inert = screen.getByRole('row', { name: /Back/ })
      expect(disclosed).toHaveAttribute('aria-expanded', String(isExpanded))
      expect(disclosed.classList.contains('ledger-row--open')).toBe(isExpanded)
      expect(
        disclosed.querySelector('.fold-arrow')?.classList.contains('fold-arrow--expanded'),
      ).toBe(isExpanded)
      expect(disclosed).toHaveAttribute('aria-description', 'Opens a list of choices')
      expect(disclosed).toHaveClass('ledger-row--actionable')
      expect(inert).not.toHaveClass('ledger-row--actionable')
      expect(inert).not.toHaveAttribute('aria-expanded')
      expect(inert).not.toHaveAttribute('aria-description')
      expect(inert.querySelector('.fold-arrow')).toBeNull()
      await user.click(inert)
      fireEvent.keyDown(inert, { key: 'Enter' })
      fireEvent.keyDown(inert, { key: ' ' })
      expect(toggle).not.toHaveBeenCalled()
      await user.click(disclosed)
      fireEvent.keyDown(disclosed, { key: 'Enter' })
      fireEvent.keyDown(disclosed, { key: ' ' })
      expect(toggle).toHaveBeenCalledTimes(3)
      await user.click(screen.getByRole('button', { name: 'Clear Belt' }))
      expect(clear).toHaveBeenCalledOnce()
      expect(toggle).toHaveBeenCalledTimes(3)
      expect(disclosed).toHaveFocus()
      expect(within(disclosed).getAllByRole('cell')).toHaveLength(columns.length + 1)
    },
  )

  it('advertises exactly the rows whose declaration opens a hover card', () => {
    const targets = [null, 'set', 'enchantment']
    const { container, rerender } = render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={() => {}}
        isVirtualized={false}
        hoverCard={(row) =>
          targets[row.id - 1]
            ? createHoverCard({ kind: targets[row.id - 1]!, delayMs: 0, render: () => row.name })
            : null
        }
      />,
    )
    const shownRows = [...container.querySelectorAll('.ledger-row')]
    expect(shownRows.map((row) => row.getAttribute('data-hover-card-kind'))).toEqual(targets)
    expect(container.querySelectorAll('[data-hover-card-kind]')).toHaveLength(
      targets.filter(Boolean).length,
    )
    rerender(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={() => {}}
        isVirtualized={false}
      />,
    )
    expect(container.querySelector('[data-hover-card-kind]')).toBeNull()
  })

  it.each([
    { columnOrder: ['name', 'type', 'value'] },
    { columnOrder: ['name', 'value', 'type'] },
    { columnOrder: ['type', 'name', 'value'] },
    { columnOrder: ['type', 'value', 'name'] },
    { columnOrder: ['value', 'name', 'type'] },
    { columnOrder: ['value', 'type', 'name'] },
  ])('renders headings independently of columns in order $columnOrder', async ({ columnOrder }) => {
    const headings = [
      { kind: 'heading', name: 'Augment sockets' },
      { kind: 'collapsibleHeading', name: 'First set' },
      { kind: 'subheading', name: 'Two pieces' },
    ] as const
    const renderCell = vi.fn(() => null)
    const headingColumns: LedgerColumn<(typeof headings)[number]>[] = [
      { key: 'type', label: 'Type', minWidth: 80, sortValue: () => null, render: renderCell },
      {
        key: 'name',
        label: 'Name',
        isPrimary: true,
        minWidth: 120,
        sortValue: (row) => row.name,
        render: renderCell,
      },
      { key: 'value', label: 'Value', minWidth: 80, sortValue: () => null, render: renderCell },
    ]
    render(
      <LedgerTable
        columns={headingColumns}
        columnOrder={columnOrder}
        rowCount={headings.length}
        rowAt={(index) => headings[index]}
        rowKey={(row) => row.kind}
        rowKind={(row) => row.kind}
        renderHeading={(row, isExpanded) =>
          isExpanded === undefined ? row.name : `${row.name} expanded ${isExpanded}`
        }
        rowDisclosure={() => null}
        isVirtualized={false}
      />,
    )
    expect(screen.getAllByRole('columnheader').map((header) => header.dataset.columnKey)).toEqual(
      columnOrder,
    )
    expect(screen.getByRole('cell', { name: 'Augment sockets' })).toBeVisible()
    await userEvent.click(screen.getByRole('cell', { name: 'First set expanded false' }))
    expect(screen.getByRole('cell', { name: 'First set expanded true' })).toBeVisible()
    expect(screen.getByRole('cell', { name: 'Two pieces' })).toBeVisible()
    expect(renderCell).not.toHaveBeenCalled()
  })

  it('collapses each heading independently and navigates through visible rows', async () => {
    const groupedRows = [
      { id: 1, name: 'First set', ml: 0 },
      { id: 2, name: 'First tier', ml: 0 },
      { id: 3, name: 'First bonus', ml: 3 },
      { id: 4, name: 'Second set', ml: 0 },
      { id: 5, name: 'Second tier', ml: 0 },
      { id: 6, name: 'Second bonus', ml: 6 },
    ]
    render(
      <LedgerTable
        columns={columns}
        rowCount={groupedRows.length}
        rowAt={(index) => groupedRows[index]}
        rowKey={(row) => row.id}
        rowKind={(row) =>
          row.name.endsWith('set')
            ? 'collapsibleHeading'
            : row.name.endsWith('tier')
              ? 'subheading'
              : 'row'
        }
        renderHeading={(row) => row.name}
        onRowActivate={vi.fn()}
        isVirtualized={false}
      />,
    )
    const firstHeading = screen.getByRole('row', { name: /First set/ })
    const secondHeading = screen.getByRole('row', { name: /Second set/ })
    expect(firstHeading).toHaveAttribute('aria-expanded', 'false')
    expect(secondHeading).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('row', { name: /First bonus/ })).toBeNull()
    expect(screen.queryByRole('row', { name: /Second bonus/ })).toBeNull()
    act(() => firstHeading.focus())
    await userEvent.keyboard('{Enter}')
    expect(firstHeading).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('row', { name: /First tier/ })).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('row', { name: /First bonus/ })).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: /Second bonus/ })).toBeNull()
    await userEvent.keyboard('{End} ')
    expect(secondHeading).toHaveFocus()
    expect(secondHeading).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('row', { name: /Second bonus/ })).toBeInTheDocument()
    await userEvent.click(firstHeading)
    expect(firstHeading).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('row', { name: /First bonus/ })).toBeNull()
    expect(screen.getByRole('row', { name: /Second bonus/ })).toBeInTheDocument()
  })
  it('uses the same ring and row fill for keyboard focus and pinning', () => {
    const rowStyle = [...ledgerStyles.matchAll(/^\.ledger-row\s*\{([\s\S]*?)\n\}/gm)].find(
      ([, style]) => style.includes('cursor: pointer'),
    )?.[1]
    const selectedStyle = ledgerStyles.match(/\.ledger-row--selected\s*\{([^}]+)\}/)?.[1]
    const selectedNameStyle = ledgerStyles.match(
      /\.ledger-row--selected \.ledger-cell--primary\s*\{([^}]+)\}/,
    )?.[1]
    const focusedRule = globalStyles.match(
      /\.focus-ring-row:is\(([^{]+)\)\s*\{\s*&::before\s*\{([^}]+)\}/,
    )
    const focusedStyle = focusedRule?.[2]
    const globalFocusStyle = globalStyles.match(
      /:focus-visible,\s*\[data-hover-card-pinned\]\s*\{([^}]+)\}/,
    )?.[1]
    const globalProxyStyle = globalStyles.match(
      /:is\(\s*\.focus-ring-proxy:focus-visible,[\s\S]*?\.focus-ring-proxy--sibling\s*\)::after\s*\{([^}]+)\}/,
    )?.[1]
    const proxyStyle = globalStyles.match(/\.focus-ring-proxy\s*\{([^}]+)\}/)?.[1]
    expect(rowStyle).not.toContain('&:hover')
    expect(rowStyle).not.toContain('border-radius')
    expect(selectedStyle).not.toContain('background:')
    expect(selectedStyle).not.toMatch(/box-shadow|outline|border-left/)
    expect(selectedNameStyle).toContain('color: var(--text-accent)')
    expect(selectedNameStyle).toContain('font-weight: var(--fw-semibold)')
    expect(ledgerStyles).not.toContain('ledger-row--keyboard-highlighted')
    expect(focusedRule).not.toBeNull()
    expect(focusedStyle).toContain('background: var(--focus-ring-row-fill, var(--surface-hover))')
    expect(focusedRule?.[0]).toContain('[data-hover-card-pinned]')
    expect(focusedStyle).toContain('border-radius: var(--focus-ring-corner-radius)')
    expect(focusedStyle).not.toMatch(/outline|border-left/)
    expect(proxyStyle).toContain('outline-color: transparent')
    expect(globalProxyStyle).toContain("content: ''")
    expect(globalStyles).toContain(
      ':is(:focus-visible, [data-hover-card-pinned]) + .focus-ring-proxy--sibling',
    )
    expect(globalStyles).toContain('.focus-ring-proxy--container:has(:focus-visible)')
    expect(ledgerStyles).not.toContain('[data-hover-card-pinned]')
    expect(selectedStyle).toContain('--focus-ring-row-fill: var(--surface-selected)')
    expect(globalStyles).not.toContain('--pinned-anchor-')
    expect(globalStyles).toContain('--focus-ring-corner-radius: var(--radius-sm)')
    expect(globalProxyStyle).toContain(
      'border: var(--focus-ring-width) solid var(--focus-ring-color)',
    )
    expect(globalFocusStyle).toContain(
      'outline: var(--focus-ring-width) solid var(--focus-ring-color)',
    )

    const primaryColumns = columns.map((column) =>
      column.key === 'name' ? { ...column, key: 'display', isPrimary: true } : column,
    )

    render(
      <LedgerTable
        columns={primaryColumns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        selectedRowKey={2}
        onRowActivate={vi.fn()}
        isVirtualized={false}
      />,
    )
    const selectedRow = screen.getByRole('row', { name: /Back/ })
    expect(selectedRow).toHaveClass('ledger-row--selected')
    expect(selectedRow).toHaveClass('focus-ring-proxy')
    expect(selectedRow).toHaveClass('focus-ring-row')
    expect(selectedRow).toHaveClass('focus-ring-row--selected')
    expect(within(selectedRow).getByRole('cell', { name: 'Back' })).toHaveClass(
      'ledger-cell--primary',
    )
  })

  it('moves focus from search through rows while skipping headings and keeping focus on Enter', async () => {
    const groupedRows = [{ id: 0, name: 'Items', ml: 0 }, ...rows]
    const onRowActivate = vi.fn()
    function SearchableLedger(): React.JSX.Element {
      const navigationInputRef = useRef<HTMLInputElement>(null)
      return (
        <>
          <input ref={navigationInputRef} aria-label="Search rows" />
          <LedgerTable
            columns={columns}
            rowCount={groupedRows.length}
            rowAt={(index) => groupedRows[index]}
            rowKey={(row) => row.id}
            rowKind={(row) => (row.id === 0 ? 'heading' : 'row')}
            renderHeading={(row) => row.name}
            onRowActivate={onRowActivate}
            navigationInputRef={navigationInputRef}
            isVirtualized={false}
          />
        </>
      )
    }
    render(<SearchableLedger />)
    const search = screen.getByRole('textbox', { name: 'Search rows' })
    search.focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('row', { name: /Belt/ })).toHaveFocus()
    expect(search).not.toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('row', { name: /Back/ })).toHaveFocus()
    await userEvent.keyboard('{End}{Enter}')
    expect(screen.getByRole('row', { name: /Body/ })).toHaveFocus()
    expect(onRowActivate).toHaveBeenCalledWith(rows[2], 'keyboard')
    await userEvent.keyboard('{Home}{ArrowUp}')
    expect(screen.getByRole('row', { name: /Belt/ })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('row', { name: /Belt/ })).toHaveFocus()
    expect(document.querySelector('.ledger-plain-body')).not.toHaveAttribute('tabindex')
    search.focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('row', { name: /Belt/ })).toHaveFocus()
  })

  it.each([
    { afterRowCount: 2, lineIndex: 2 },
    { afterRowCount: 9, lineIndex: 3 },
  ])(
    'draws a line after $afterRowCount rows that the arrow keys pass over',
    async ({ afterRowCount, lineIndex }) => {
      render(
        <LedgerTable
          columns={columns}
          rowCount={rows.length}
          rowAt={(index) => rows[index]}
          rowKey={(row) => row.id}
          rowDisclosure={() => null}
          isVirtualized={false}
          hasColumnHeaders={false}
          insertedLine={{ afterRowCount, content: <button>Show less</button> }}
        />,
      )
      const lines = screen.getAllByRole('row')
      expect(lines).toHaveLength(rows.length + 1)
      expect(lines[lineIndex]).toBe(screen.getByRole('button').closest('[role="row"]'))
      expect(within(lines[lineIndex]).getByRole('cell')).toHaveTextContent('Show less')
      expect(lines.filter((line) => line.tabIndex === 0)).toHaveLength(1)
      await userEvent.tab()
      for (const row of rows) {
        expect(screen.getByRole('row', { name: new RegExp(row.name) })).toHaveFocus()
        await userEvent.keyboard('{ArrowDown}')
      }
    },
  )

  it('gives a row’s card to the whole row when the row acts, and to its name when it does not', () => {
    vi.useFakeTimers()
    const names = ['Opens a picker', 'Only has a card', 'Has nothing', 'Folds a set']
    const nameColumns: LedgerColumn<string>[] = [
      {
        key: 'name',
        label: 'Name',
        isPrimary: true,
        minWidth: 120,
        sortValue: (name) => name,
        render: (name, cell) => (
          <span data-testid="name" {...cell?.nameProps}>
            {name}
          </span>
        ),
      },
      {
        key: 'type',
        label: 'Type',
        minWidth: 80,
        sortValue: (name) => name,
        render: () => <span data-testid="type">Type</span>,
      },
    ]
    render(
      <HoverCardProvider>
        <LedgerTable
          columns={nameColumns}
          rowCount={names.length}
          rowAt={(index) => names[index]}
          rowKey={(name) => name}
          rowKind={(name) => (name === 'Folds a set' ? 'collapsibleHeading' : 'row')}
          renderHeading={(name) => <span data-testid="name">{name}</span>}
          rowDisclosure={(name) =>
            name === 'Opens a picker'
              ? { isExpanded: false, description: 'Opens choices', onToggle: () => {} }
              : null
          }
          hoverCard={(name) =>
            name === 'Has nothing'
              ? null
              : createHoverCard({ kind: 'enchantment', delayMs: 0, render: () => `${name} card` })
          }
          isVirtualized={false}
          hasColumnHeaders={false}
        />
      </HoverCardProvider>,
    )
    const cardOver = (element: Element | null): string | null => {
      if (!element) return null
      fireEvent.mouseEnter(element)
      act(() => vi.runAllTimers())
      const card = screen.queryByRole('dialog')?.querySelector('.hover-card__content')
      const text = card?.textContent ?? null
      fireEvent.mouseLeave(element)
      act(() => vi.runAllTimers())
      return text
    }
    expect(
      names.map((name) => {
        const row = screen.getByText(name).closest('.ledger-row')!
        const nameElement = row.querySelector('[data-testid="name"]')!
        return {
          name,
          overRow: cardOver(row),
          overType: cardOver(row.querySelector('[data-testid="type"]')),
          overName: cardOver(nameElement),
          isNameMarked: nameElement.hasAttribute('data-toggles-card'),
          isRowInert: row.classList.contains('focus-ring-row--inert'),
        }
      }),
    ).toEqual([
      {
        name: 'Opens a picker',
        overRow: 'Opens a picker card',
        overType: 'Opens a picker card',
        overName: 'Opens a picker card',
        isNameMarked: false,
        isRowInert: false,
      },
      {
        name: 'Only has a card',
        overRow: null,
        overType: null,
        overName: 'Only has a card card',
        isNameMarked: true,
        isRowInert: true,
      },
      {
        name: 'Has nothing',
        overRow: null,
        overType: null,
        overName: null,
        isNameMarked: false,
        isRowInert: true,
      },
      {
        name: 'Folds a set',
        overRow: 'Folds a set card',
        overType: null,
        overName: 'Folds a set card',
        isNameMarked: false,
        isRowInert: false,
      },
    ])
  })

  it('opens and closes the card of a focused row that does not act with Enter or Space', async () => {
    render(
      <HoverCardProvider>
        <LedgerTable
          columns={columns}
          rowCount={rows.length}
          rowAt={(index) => rows[index]}
          rowKey={(row) => row.id}
          rowDisclosure={() => null}
          hoverCard={(row) =>
            createHoverCard({
              kind: 'enchantment',
              delayMs: 100_000,
              render: () => `${row.name} card`,
            })
          }
          isVirtualized={false}
          hasColumnHeaders={false}
        />
      </HoverCardProvider>,
    )
    await userEvent.tab()
    const row = screen.getByRole('row', { name: /Belt/ })
    expect(row).toHaveFocus()
    expect(row).not.toHaveAttribute('aria-expanded')
    for (const key of ['{Enter}', ' ']) {
      await userEvent.keyboard(key)
      expect(screen.getByRole('dialog')).toHaveTextContent('Belt card')
      await userEvent.keyboard(key)
      expect(screen.queryByRole('dialog')).toBeNull()
    }
    await userEvent.keyboard('{Enter}{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(row).toHaveFocus()
  })

  it('takes a line between rows only where every row is drawn', () => {
    const virtualizedProps = {
      columns: [],
      rowCount: 0,
      rowAt: () => null,
      rowKey: () => '',
      rowDisclosure: () => null,
      insertedLine: { afterRowCount: 1, content: 'Show less' },
    }
    // @ts-expect-error A virtualized body has no place for a line between rows.
    const invalidProps: ComponentProps<typeof LedgerTable> = virtualizedProps
    expect(invalidProps).toBe(virtualizedProps)
  })

  it('tabs to the selected row and keeps it focused on Escape', async () => {
    render(
      <>
        <button>Before table</button>
        <LedgerTable
          columns={columns}
          rowCount={rows.length}
          rowAt={(index) => rows[index]}
          rowKey={(row) => row.id}
          selectedRowKey={2}
          onRowActivate={vi.fn()}
          isVirtualized={false}
        />
        <button>After table</button>
      </>,
    )
    screen.getByRole('button', { name: 'Before table' }).focus()
    await userEvent.tab()
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('row', { name: /Back/ })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('row', { name: /Back/ })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'After table' })).toHaveFocus()
    await userEvent.tab({ shift: true })
    expect(screen.getByRole('row', { name: /Back/ })).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}')
    expect(screen.getByRole('row', { name: /Belt/ })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'After table' })).toHaveFocus()
    await userEvent.tab({ shift: true })
    expect(screen.getByRole('row', { name: /Back/ })).toHaveFocus()
  })

  it('opens the focused row card after the hover delay, switches cards, and pins with Alt', () => {
    vi.useFakeTimers()
    try {
      render(
        <HoverCardProvider>
          <LedgerTable
            columns={columns}
            rowCount={rows.length}
            rowAt={(index) => rows[index]}
            rowKey={(row) => row.id}
            onRowActivate={vi.fn()}
            hoverCard={(row) =>
              createHoverCard({
                kind: 'item',
                delayMs: 260,
                render: () => <span>{row.name} card</span>,
              })
            }
            isVirtualized={false}
          />
        </HoverCardProvider>,
      )
      const belt = screen.getByRole('row', { name: /Belt/ })
      const back = screen.getByRole('row', { name: /Back/ })
      fireEvent.keyDown(document, { key: 'Tab' })
      act(() => belt.focus())
      act(() => vi.advanceTimersByTime(259))
      expect(screen.queryByRole('dialog')).toBeNull()
      act(() => vi.advanceTimersByTime(1))
      expect(screen.getByText('Belt card')).toBeInTheDocument()
      fireEvent.keyDown(belt, { key: 'ArrowDown' })
      act(() => back.focus())
      expect(screen.queryByRole('dialog')).toBeNull()
      act(() => vi.advanceTimersByTime(260))
      expect(screen.getByText('Back card')).toBeInTheDocument()
      tapPinKey(back)
      act(() => vi.runOnlyPendingTimers())
      expect(back).toHaveAttribute('data-hover-card-pinned')
      expect(screen.getByRole('dialog')).toHaveFocus()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(back).toHaveFocus()
      expect(back).not.toHaveAttribute('data-hover-card-pinned')
      fireEvent.keyDown(back, { key: 'Escape' })
      expect(back).toHaveFocus()
    } finally {
      vi.useRealTimers()
    }
  })

  it('closes an unpinned focused row card and keeps focus on the row', () => {
    vi.useFakeTimers()
    try {
      render(
        <HoverCardProvider>
          <LedgerTable
            columns={columns}
            rowCount={rows.length}
            rowAt={(index) => rows[index]}
            rowKey={(row) => row.id}
            onRowActivate={vi.fn()}
            hoverCard={(row) =>
              createHoverCard({
                kind: 'item',
                delayMs: 260,
                render: () => <span>{row.name} card</span>,
              })
            }
            isVirtualized={false}
          />
        </HoverCardProvider>,
      )
      const belt = screen.getByRole('row', { name: /Belt/ })
      fireEvent.keyDown(document, { key: 'Tab' })
      act(() => belt.focus())
      act(() => vi.advanceTimersByTime(260))
      expect(screen.getByText('Belt card')).toBeInTheDocument()
      fireEvent.keyDown(belt, { key: 'Escape' })
      expect(belt).toHaveFocus()
      expect(screen.queryByRole('dialog')).toBeNull()
      fireEvent.keyDown(belt, { key: 'Escape' })
      expect(belt).toHaveFocus()
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps focus on the row and cancels a card that has not opened', () => {
    vi.useFakeTimers()
    try {
      render(
        <HoverCardProvider>
          <LedgerTable
            columns={columns}
            rowCount={rows.length}
            rowAt={(index) => rows[index]}
            rowKey={(row) => row.id}
            onRowActivate={vi.fn()}
            hoverCard={(row) =>
              createHoverCard({
                kind: 'item',
                delayMs: 260,
                render: () => <span>{row.name} card</span>,
              })
            }
            isVirtualized={false}
          />
        </HoverCardProvider>,
      )
      const belt = screen.getByRole('row', { name: /Belt/ })
      act(() => belt.focus())
      act(() => vi.advanceTimersByTime(259))
      expect(screen.queryByRole('dialog')).toBeNull()
      fireEvent.keyDown(belt, { key: 'Escape' })
      expect(belt).toHaveFocus()
      act(() => vi.advanceTimersByTime(260))
      expect(screen.queryByRole('dialog')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  describe('when the selected row is offscreen', () => {
    function renderLedger(): {
      user: ReturnType<typeof userEvent.setup>
      standIn: HTMLElement
      selected: HTMLElement
      header: HTMLElement
      onRowActivate: ReturnType<typeof vi.fn>
    } {
      const user = userEvent.setup()
      const onRowActivate = vi.fn()
      render(
        <LedgerTable
          columns={columns}
          rowCount={rows.length}
          rowAt={(index) => rows[index]}
          rowKey={(row) => row.id}
          selectedRowKey={rows[2].id}
          onRowActivate={onRowActivate}
        />,
      )
      const standIn = screen.getByRole('row', { name: /Belt/ })
      expect(standIn).toHaveAttribute('tabindex', '0')
      const header = screen.getByRole('columnheader', { name: 'Name' })
      const selected = screen.getByRole('row', { name: /Body/ })
      return { user, standIn, selected, header, onRowActivate }
    }

    it('keeps focus on a pressed stand-in row until the click activates it', async () => {
      const { user, standIn, onRowActivate } = renderLedger()
      await user.pointer({ target: within(standIn).getByText('Belt'), keys: '[MouseLeft>]' })
      expect(standIn).toHaveFocus()
      expect(onRowActivate).not.toHaveBeenCalled()
      await user.pointer('[/MouseLeft]')
      expect(onRowActivate).toHaveBeenCalledWith(rows[0], 'pointer')
    })

    it.each(['release outside', 'cancel', 'drag', 'scroll'])(
      'redirects Tab after a press on an already focused row ends with %s',
      async (ending) => {
        const { user, standIn, selected, header } = renderLedger()
        await user.click(standIn)
        expect(standIn).toHaveFocus()
        fireEvent.pointerDown(standIn, { buttons: 1 })
        fireEvent.mouseDown(standIn, { buttons: 1 })
        if (ending === 'release outside') {
          fireEvent.pointerUp(document.body)
          fireEvent.mouseUp(document.body)
        }
        if (ending === 'cancel') fireEvent.pointerCancel(document.body)
        if (ending === 'drag') fireEvent.dragStart(standIn)
        if (ending === 'scroll') fireEvent.scroll(standIn.parentElement!)
        act(() => header.focus())
        await user.tab()
        expect(selected).toHaveFocus()
      },
    )

    it('redirects focus after a mousedown whose default focus was cancelled', () => {
      vi.useFakeTimers()
      try {
        const { standIn, selected, header } = renderLedger()
        act(() => header.focus())
        window.addEventListener('mousedown', (event) => event.preventDefault(), { once: true })
        expect(fireEvent.mouseDown(standIn, { buttons: 1 })).toBe(false)
        expect(header).toHaveFocus()
        act(() => vi.advanceTimersByTime(0))
        act(() => standIn.focus())
        expect(selected).toHaveFocus()
      } finally {
        vi.useRealTimers()
      }
    })

    it('redirects a later programmatic focus even while the mouse button is held', async () => {
      const { user, standIn, selected, header } = renderLedger()
      await user.pointer({ target: standIn, keys: '[MouseLeft>]' })
      expect(standIn).toHaveFocus()
      act(() => header.focus())
      act(() => standIn.focus())
      expect(selected).toHaveFocus()
    })

    it('leaves focus to the browser on compatibility mousedown after a touch release', () => {
      const { standIn } = renderLedger()
      const cell = within(standIn).getByText('Belt')
      fireEvent.pointerDown(cell, { pointerType: 'touch' })
      fireEvent.pointerUp(cell, { pointerType: 'touch' })
      expect(fireEvent.mouseDown(cell, { buttons: 1 })).toBe(true)
      expect(standIn).not.toHaveFocus()
      act(() => standIn.focus())
      expect(standIn).toHaveFocus()
    })
  })

  it('opens cards after focus jumps and tabs back to an offscreen active row', async () => {
    vi.useFakeTimers()
    const originalScrollTo = HTMLElement.prototype.scrollTo
    HTMLElement.prototype.scrollTo = function (
      options: ScrollToOptions | number = {},
      y?: number,
    ): void {
      this.scrollTop = (typeof options === 'number' ? y : options.top) ?? 0
      fireEvent.scroll(this)
    }
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private callback: ResizeObserverCallback
        constructor(callback: ResizeObserverCallback) {
          this.callback = callback
        }
        observe(target: Element): void {
          if (!target.classList.contains('ledger-body')) return
          this.callback(
            [{ target, contentRect: new DOMRect(0, 0, 600, 128) } as ResizeObserverEntry],
            this as ResizeObserver,
          )
        }
        unobserve(): void {}
        disconnect(): void {}
      },
    )
    try {
      const virtualRows = Array.from({ length: 120 }, (_, index) => ({
        id: index + 1,
        name: `Belt ${index + 1}`,
        ml: index + 1,
      }))
      function VirtualLedger(): React.JSX.Element {
        const navigationInputRef = useRef<HTMLInputElement>(null)
        return (
          <HoverCardProvider>
            <input ref={navigationInputRef} aria-label="Search rows" />
            <LedgerTable
              columns={columns}
              rowCount={virtualRows.length}
              rowAt={(index) => virtualRows[index]}
              rowKey={(row) => row.id}
              onRowActivate={vi.fn()}
              navigationInputRef={navigationInputRef}
              hoverCard={(row) =>
                createHoverCard({
                  kind: 'item',
                  delayMs: 260,
                  render: () => <span>{row.name} card</span>,
                })
              }
            />
          </HoverCardProvider>
        )
      }
      render(
        <StrictMode>
          <VirtualLedger />
        </StrictMode>,
      )
      const body = document.querySelector<HTMLElement>('.ledger-body')!
      expect(body).not.toHaveAttribute('tabindex')
      Object.defineProperty(body, 'clientHeight', { value: 128, configurable: true })
      const search = screen.getByRole('textbox', { name: 'Search rows' })
      act(() => search.focus())
      fireEvent.keyDown(search, { key: 'ArrowDown' })
      expect(screen.getByRole('row', { name: /Belt 1/ })).toHaveFocus()
      act(() => vi.advanceTimersByTime(260))
      expect(screen.getByText('Belt 1 card')).toBeInTheDocument()
      fireEvent.keyDown(screen.getByRole('row', { name: /Belt 1/ }), { key: 'PageDown' })
      expect(screen.getByRole('row', { name: /Belt 5/ })).toHaveFocus()
      expect(screen.queryByRole('row', { name: /Belt 120/ })).toBeNull()
      act(() => search.focus())
      fireEvent.keyDown(search, { key: 'ArrowUp' })
      expect(body.scrollTop).toBeGreaterThan(0)
      expect(screen.getByRole('row', { name: /Belt 120/ })).toHaveFocus()
      act(() => vi.advanceTimersByTime(260))
      expect(screen.getByText('Belt 120 card')).toBeInTheDocument()
      act(() => {
        body.scrollTop = 0
        fireEvent.scroll(body)
      })
      expect(screen.queryByRole('row', { name: /Belt 120/ })).toBeNull()
      act(() => screen.getByRole('columnheader', { name: 'Name' }).focus())
      vi.useRealTimers()
      await userEvent.tab()
      expect(screen.getByRole('row', { name: /Belt 120/ })).toHaveFocus()
    } finally {
      HTMLElement.prototype.scrollTo = originalScrollTo
      vi.unstubAllGlobals()
      vi.useRealTimers()
    }
  })

  it('sorts from headers and navigates with one tab stop', async () => {
    const onRowActivate = vi.fn()
    render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={onRowActivate}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    await userEvent.click(screen.getByRole('columnheader', { name: 'ML' }))
    expect(
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent),
    ).toEqual(['Back20Pack', 'Body12Pack', 'Belt4Pack'])
    const firstRow = screen.getAllByRole('row')[1]
    act(() => firstRow.focus())
    await userEvent.keyboard('{ArrowDown}{End}{Home}{Enter}')
    expect(screen.getAllByRole('row')[1]).toHaveFocus()
    expect(onRowActivate).toHaveBeenCalledWith(rows[1], 'keyboard')
    expect(screen.getAllByRole('row').filter((row) => row.tabIndex === 0)).toHaveLength(1)
    expect(document.querySelector('.ledger-plain-body')).not.toHaveAttribute('tabindex')
  })

  it('uses fitted compact sizes for headers, cells and resize limits', () => {
    const bounds = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        return { width: this.classList.contains('ledger-table') ? 152 : 0 } as DOMRect
      })
    const responsiveColumns = columns.map((column) =>
      column.key === 'ml' ? { ...column, compact: { minWidth: 24, width: 32 } } : column,
    )
    const props = {
      columns: responsiveColumns,
      rowCount: rows.length,
      rowAt: (index: number) => rows[index],
      rowKey: (row: (typeof rows)[number]) => row.id,
      onRowActivate: vi.fn(),
      isVirtualized: false as const,
      viewportWidth: 375,
    }
    render(<LedgerTable {...props} shouldFitColumns />)
    const header = screen.getByRole('columnheader', { name: 'ML' })
    const cell = within(screen.getByRole('row', { name: /Belt/ })).getByRole('cell', { name: '4' })
    expect(header).toHaveStyle({ flex: '0 0 32px', minWidth: '24px' })
    expect(cell).toHaveStyle({ flex: '0 0 32px', minWidth: '24px' })

    fireEvent.pointerDown(screen.getByRole('separator', { name: 'Resize ML' }), {
      button: 0,
      pointerId: 1,
      isPrimary: true,
      clientX: 0,
    })
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 100 })
    expect(header).toHaveStyle({ flex: '0 0 24px', minWidth: '24px' })
    expect(cell).toHaveStyle({ flex: '0 0 24px', minWidth: '24px' })
    fireEvent.pointerUp(window, { pointerId: 1 })

    bounds.mockRestore()
  })

  it('hides columns at narrow widths and keeps selection marked', () => {
    const view = render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        selectedRowKey={2}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    act(() => screen.getByRole('columnheader', { name: 'Pack' }).focus())
    view.rerender(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        selectedRowKey={2}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={375}
      />,
    )
    expect(screen.queryByRole('columnheader', { name: /Pack/ })).toBeNull()
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('row', { name: /Back/ })).toHaveAttribute('aria-current', 'true')
  })

  it('tabs into the current header and row in either direction', async () => {
    render(
      <>
        <button>Last filter chip</button>
        <LedgerTable
          columns={columns}
          rowCount={rows.length}
          rowAt={(index) => rows[index]}
          rowKey={(row) => row.id}
          onRowActivate={vi.fn()}
          isVirtualized={false}
          viewportWidth={800}
        />
        <button>After ledger</button>
      </>,
    )
    screen.getByRole('button', { name: 'Last filter chip' }).focus()
    await userEvent.tab()
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('columnheader', { name: 'ML' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('row', { name: /Belt/ })).toHaveFocus()
    await userEvent.tab({ shift: true })
    expect(screen.getByRole('columnheader', { name: 'ML' })).toHaveFocus()
    await userEvent.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Last filter chip' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('columnheader', { name: 'ML' })).toHaveFocus()
    expect(screen.getAllByRole('columnheader').filter((header) => header.tabIndex >= 0)).toEqual([
      screen.getByRole('columnheader', { name: 'ML' }),
    ])
    expect(screen.queryByRole('button', { name: /^Sort |^Move / })).toBeNull()
  })

  it('skips the absent body when empty and keeps the empty message in the DOM', async () => {
    render(
      <>
        <button>Before ledger</button>
        <LedgerTable
          columns={columns}
          rowCount={0}
          rowAt={(index) => rows[index]}
          rowKey={(row) => row.id}
          onRowActivate={vi.fn()}
          isVirtualized={false}
          emptyState="No rows match."
        />
        <button>After ledger</button>
      </>,
    )
    screen.getByRole('button', { name: 'Before ledger' }).focus()
    await userEvent.tab()
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'After ledger' })).toHaveFocus()
    expect(screen.getByText('No rows match.')).toBeVisible()
  })

  it('starts at the first visible header when the initial order is controlled', () => {
    render(
      <LedgerTable
        columns={columns}
        columnOrder={['ml', 'name', 'pack']}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={375}
      />,
    )
    expect(screen.getByRole('columnheader', { name: 'ML' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('tabindex', '-1')
  })

  it('renders every column when a controlled order misses one of them', () => {
    render(
      <LedgerTable
        columns={columns}
        columnOrder={['ml', 'name']}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    expect(screen.getAllByRole('columnheader').map((header) => header.dataset.columnKey)).toEqual([
      'name',
      'ml',
      'pack',
    ])
  })

  it('emits a full permutation after a move from an outdated controlled order', async () => {
    const onColumnOrderChange = vi.fn()
    render(
      <LedgerTable
        columns={columns}
        columnOrder={['ml', 'name']}
        onColumnOrderChange={onColumnOrderChange}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    act(() => screen.getByRole('columnheader', { name: 'ML' }).focus())
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(onColumnOrderChange).toHaveBeenCalledWith(['name', 'pack', 'ml'])
  })

  it('moves between visible headers with clamped arrows and Home and End', async () => {
    render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={375}
      />,
    )
    const name = screen.getByRole('columnheader', { name: 'Name' })
    const ml = screen.getByRole('columnheader', { name: 'ML' })
    act(() => name.focus())
    await userEvent.keyboard('{ArrowLeft}{End}')
    expect(ml).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    expect(ml).toHaveFocus()
    await userEvent.keyboard('{Home}{ArrowRight}{ArrowLeft}')
    expect(name).toHaveFocus()
    expect(screen.queryByRole('columnheader', { name: 'Pack' })).toBeNull()
  })

  it('sorts and flips with Enter and Space but leaves a static header unchanged', async () => {
    const staticColumns = columns.map((column) =>
      column.key === 'pack' ? { ...column, isSortable: false } : column,
    )
    render(
      <LedgerTable
        columns={staticColumns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    const ml = screen.getByRole('columnheader', { name: 'ML' })
    act(() => ml.focus())
    await userEvent.keyboard('{Enter}')
    expect(ml).toHaveAttribute('aria-sort', 'descending')
    await userEvent.keyboard(' ')
    expect(ml).toHaveAttribute('aria-sort', 'ascending')
    const pack = screen.getByRole('columnheader', { name: 'Pack' })
    act(() => pack.focus())
    await userEvent.keyboard('{Enter} ')
    expect(pack).not.toHaveAttribute('aria-sort')
    expect(ml).toHaveAttribute('aria-sort', 'ascending')
  })

  it('sorts on a plain header click but not on its resize grip or keyboard grab', async () => {
    const onSortChange = vi.fn()
    render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        onSortChange={onSortChange}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    await userEvent.click(screen.getByRole('columnheader', { name: /ML/ }))
    expect(onSortChange).toHaveBeenCalledWith({ key: 'ml', direction: 'desc' })
    await userEvent.click(screen.getByRole('separator', { name: 'Resize ML' }))
    act(() => screen.getByRole('columnheader', { name: 'ML' }).focus())
    await userEvent.keyboard('m')
    await waitFor(() =>
      expect(screen.getByRole('columnheader', { name: /ML/ })).toHaveClass(
        'ledger-header-cell--dragging',
      ),
    )
    await userEvent.keyboard('{Escape}')
    expect(onSortChange).toHaveBeenCalledTimes(1)
  })

  it('renders a static header with the same focus and reorder affordance', () => {
    const staticColumns = columns.map((column) =>
      column.key === 'pack' ? { ...column, isSortable: false } : column,
    )
    render(
      <LedgerTable
        columns={staticColumns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    const packHeader = screen.getByRole('columnheader', { name: /Pack/ })
    expect(packHeader).not.toHaveAttribute('aria-sort')
    expect(packHeader).toHaveAttribute('aria-description', expect.stringContaining('M'))
    expect(packHeader).toHaveAttribute('tabindex', '-1')
    expect(screen.queryByRole('button', { name: /^Sort |^Move / })).toBeNull()
  })

  it('moves the row tab stop to a surviving row when the list shrinks', async () => {
    const { rerender } = render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
      />,
    )
    act(() => screen.getAllByRole('row')[3].focus())
    rerender(
      <LedgerTable
        columns={columns}
        rowCount={1}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
      />,
    )
    expect(document.querySelector('.ledger-plain-body')).not.toHaveAttribute('tabindex')
    expect(screen.getAllByRole('row')[1]).toHaveAttribute('tabindex', '0')
  })

  it('requests more rows at End and continues keyboard navigation after rows append', async () => {
    const onNearEnd = vi.fn()
    const firstRows = rows.slice(0, 2)
    const props = {
      columns,
      rowKey: (row: (typeof rows)[number]) => row.id,
      onRowActivate: vi.fn(),
      onNearEnd,
      isSortedExternally: true,
      sort: { key: 'ml', direction: 'desc' as const },
      isVirtualized: false as const,
    }
    const view = render(
      <LedgerTable {...props} rowCount={firstRows.length} rowAt={(index) => firstRows[index]} />,
    )
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('Belt')
    screen.getAllByRole('row')[1].focus()
    await userEvent.keyboard('{End}')
    expect(screen.getAllByRole('row')[2]).toHaveFocus()
    expect(onNearEnd).toHaveBeenCalledOnce()
    view.rerender(<LedgerTable {...props} rowCount={rows.length} rowAt={(index) => rows[index]} />)
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getAllByRole('row')[3]).toHaveFocus()
  })

  it('resizes with a pointer on the grip without reordering either column', () => {
    render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    fireEvent.pointerDown(screen.getByRole('separator', { name: 'Resize ML' }), {
      button: 0,
      pointerId: 1,
      isPrimary: true,
      clientX: 0,
    })
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 100 })
    expect(screen.getByRole('columnheader', { name: /ML/ })).not.toHaveClass(
      'ledger-header-cell--dragging',
    )
    fireEvent.pointerUp(window, { pointerId: 1 })
    expect(screen.getByRole('columnheader', { name: /ML/ })).toHaveStyle({ flex: '0 0 40px' })
    expect(
      screen.getAllByRole('columnheader').map((header) => header.getAttribute('data-column-key')),
    ).toEqual(['name', 'ml', 'pack'])
  })

  it('reorders a column when its label is dragged to the right', async () => {
    render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    const headers = screen.getAllByRole('columnheader')
    const headerRects = [
      { x: 0, width: 120 },
      { x: 120, width: 44 },
      { x: 164, width: 168 },
    ]
    headers.forEach((header, index) => {
      vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ ...headerRects[index], y: 0, height: 30 }),
      )
    })
    fireEvent.pointerDown(screen.getByRole('columnheader', { name: 'ML' }), {
      button: 0,
      pointerId: 1,
      isPrimary: true,
      clientX: 150,
      clientY: 15,
    })
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 260, clientY: 15 })
    expect(headers[1]).toHaveClass('ledger-header-cell--dragging')
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 275, clientY: 15 })
    await waitFor(() => expect(headers[2]).toHaveClass('ledger-header-cell--over'))
    expect(headers[1].style.transform).toContain('translate3d(')
    expect(headers[1].style.transform).not.toContain('scale')
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 260, clientY: 15 })
    expect(
      screen.getAllByRole('columnheader').map((header) => header.getAttribute('data-column-key')),
    ).toEqual(['name', 'pack', 'ml'])
  })

  it('moves a column one step with Shift+Arrow and announces the position', async () => {
    render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    const ml = screen.getByRole('columnheader', { name: 'ML' })
    act(() => ml.focus())
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(screen.getAllByRole('columnheader').map((header) => header.dataset.columnKey)).toEqual([
      'name',
      'pack',
      'ml',
    ])
    expect(ml).toHaveFocus()
    expect(screen.getByTestId('ledger-header-announcement')).toHaveTextContent(
      'ML moved to position 3 of 3.',
    )
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}{Shift>}{ArrowLeft}{/Shift}')
    expect(screen.getAllByRole('columnheader').map((header) => header.dataset.columnKey)).toEqual([
      'name',
      'ml',
      'pack',
    ])
    expect(ml).toHaveFocus()
  })

  it.each([
    ['M', 'm'],
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('grabs a static header with M, moves it, and drops with %s', async (_key, dropKey) => {
    const staticColumns = columns.map((column) =>
      column.key === 'pack' ? { ...column, isSortable: false } : column,
    )
    render(
      <LedgerTable
        columns={staticColumns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    screen.getAllByRole('columnheader').forEach((header, index) => {
      vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: index * 100, y: 0, width: 100, height: 30 }),
      )
    })
    const packHeader = screen.getByRole('columnheader', { name: 'Pack' })
    act(() => packHeader.focus())
    await userEvent.keyboard('m')
    await waitFor(() =>
      expect(screen.getByRole('columnheader', { name: /Pack/ })).toHaveClass(
        'ledger-header-cell--dragging',
      ),
    )
    await userEvent.keyboard('{ArrowLeft}')
    await waitFor(() =>
      expect(screen.getByRole('columnheader', { name: /ML/ })).toHaveClass(
        'ledger-header-cell--over',
      ),
    )
    await userEvent.keyboard(dropKey)
    expect(
      screen.getAllByRole('columnheader').map((header) => header.getAttribute('data-column-key')),
    ).toEqual(['name', 'pack', 'ml'])
    expect(packHeader).toHaveFocus()
  })

  it('announces picked up, over, dropped, and cancelled columns by label', async () => {
    render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    screen.getAllByRole('columnheader').forEach((header, index) => {
      vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: index * 100, y: 0, width: 100, height: 30 }),
      )
    })
    const ml = screen.getByRole('columnheader', { name: 'ML' })
    const pack = screen.getByRole('columnheader', { name: 'Pack' })
    const liveRegion = document.querySelector<HTMLElement>('[id^="DndLiveRegion-"]')
    expect(liveRegion).not.toBeNull()
    act(() => ml.focus())
    await userEvent.keyboard('m')
    await waitFor(() => expect(liveRegion).toHaveTextContent('Picked up ML.'))
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(pack).toHaveClass('ledger-header-cell--over'))
    await waitFor(() => expect(liveRegion).toHaveTextContent('ML is over Pack.'))
    await userEvent.keyboard(' ')
    await waitFor(() => expect(liveRegion).toHaveTextContent('ML moved to position 3 of 3.'))
    await userEvent.keyboard('m')
    await waitFor(() => expect(ml).toHaveClass('ledger-header-cell--dragging'))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(liveRegion).toHaveTextContent('Move of ML cancelled.'))
  })

  it('cancels a grabbed header with Escape and preserves its order', async () => {
    render(
      <LedgerTable
        columns={columns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    screen.getAllByRole('columnheader').forEach((header, index) => {
      vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: index * 100, y: 0, width: 100, height: 30 }),
      )
    })
    const ml = screen.getByRole('columnheader', { name: 'ML' })
    act(() => ml.focus())
    await userEvent.keyboard('m{ArrowRight}{Escape}')
    expect(ml).not.toHaveClass('ledger-header-cell--dragging')
    expect(screen.getAllByRole('columnheader').map((header) => header.dataset.columnKey)).toEqual([
      'name',
      'ml',
      'pack',
    ])
    expect(ml).toHaveFocus()
  })

  it('marks Escape from a grabbed header as consumed and lets an idle header pass it up', async () => {
    const consumedFlags: boolean[] = []
    render(
      <div
        onKeyDown={(event) => {
          if (event.key === 'Escape') consumedFlags.push(event.defaultPrevented)
        }}
      >
        <LedgerTable
          columns={columns}
          rowCount={rows.length}
          rowAt={(index) => rows[index]}
          rowKey={(row) => row.id}
          onRowActivate={vi.fn()}
          isVirtualized={false}
          viewportWidth={800}
        />
      </div>,
    )
    screen.getAllByRole('columnheader').forEach((header, index) => {
      vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: index * 100, y: 0, width: 100, height: 30 }),
      )
    })
    const ml = screen.getByRole('columnheader', { name: 'ML' })
    const liveRegion = document.querySelector<HTMLElement>('[id^="DndLiveRegion-"]')!
    act(() => ml.focus())

    await userEvent.keyboard('{Escape}')
    expect(consumedFlags).toEqual([false])

    await userEvent.keyboard('m')
    await waitFor(() => expect(ml).toHaveClass('ledger-header-cell--dragging'))
    await userEvent.keyboard('{ArrowRight}{Escape}')
    await waitFor(() => expect(liveRegion).toHaveTextContent('Move of ML cancelled.'))
    expect(consumedFlags).toEqual([false, true])
  })

  it('reorders a static column from its label with the pointer', () => {
    const staticColumns = columns.map((column) =>
      column.key === 'pack' ? { ...column, isSortable: false } : column,
    )
    render(
      <LedgerTable
        columns={staticColumns}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        onRowActivate={vi.fn()}
        isVirtualized={false}
        viewportWidth={800}
      />,
    )
    screen.getAllByRole('columnheader').forEach((header, index) => {
      vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: index * 100, y: 0, width: 100, height: 30 }),
      )
    })
    const packHeader = screen.getByRole('columnheader', { name: /Pack/ })
    fireEvent.pointerDown(
      within(packHeader).getByText('Pack', { selector: '.ledger-header-label__text' }),
      {
        button: 0,
        pointerId: 1,
        isPrimary: true,
        clientX: 250,
        clientY: 15,
      },
    )
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 140, clientY: 15 })
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 125, clientY: 15 })
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 125, clientY: 15 })
    expect(
      screen.getAllByRole('columnheader').map((header) => header.getAttribute('data-column-key')),
    ).toEqual(['name', 'pack', 'ml'])
    expect(packHeader).not.toHaveAttribute('aria-sort')
  })

  it('does not sort the same rows again for an unrelated render', () => {
    const sortValue = vi.fn((row: (typeof rows)[number]) => row.ml)
    const stableColumns = columns.map((column) =>
      column.key === 'ml' ? { ...column, sortValue } : column,
    )
    const rowAt = (index: number): (typeof rows)[number] => rows[index]
    const onRowActivate = vi.fn()
    const props = {
      columns: stableColumns,
      rowCount: rows.length,
      rowAt,
      rowKey: (row: (typeof rows)[number]) => row.id,
      onRowActivate,
      isVirtualized: false as const,
      initialSort: { key: 'ml', direction: 'desc' as const },
    }
    const { rerender } = render(<LedgerTable {...props} label="Before" />)
    const comparisons = sortValue.mock.calls.length
    expect(comparisons).toBeGreaterThan(0)
    rerender(<LedgerTable {...props} label="After" />)
    expect(sortValue).toHaveBeenCalledTimes(comparisons)
  })
})
