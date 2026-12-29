import type { ComponentProps } from 'react'
import { expect, it } from 'vitest'
import { LedgerTable, type LedgerCell } from '../LedgerTable'
import { useHoverCardControl, useHoverCard, createHoverCard, type HoverCard } from './HoverCard'

it('requires handlers for a ledger name with a card', () => {
  // @ts-expect-error a name with no handlers cannot open a card
  const cell: LedgerCell = { nameProps: {} }
  expect(cell.nameProps).toBeDefined()
})

function UncheckedAnchor(): null {
  const { goTo } = useHoverCardControl()
  goTo(null)
  // @ts-expect-error a navigation destination is required
  goTo()
  // @ts-expect-error only null clears the list
  goTo(undefined)
  // @ts-expect-error inline cards bypass the constructor
  useHoverCard({ kind: 'item', delayMs: 120, render: () => 'Item' })
  return null
}

it('requires constructed cards for names and ledger rows, including copies', () => {
  // @ts-expect-error a plain object has no card identity
  const plain: HoverCard = { kind: 'item', delayMs: 120, render: () => 'Item' }
  type RowCard = ComponentProps<typeof LedgerTable<string>>['hoverCard']
  // @ts-expect-error the ledger cannot make a card inline
  const rowCard: RowCard = (name) => ({ kind: 'item', delayMs: 120, render: () => name })
  // @ts-expect-error spreading a card drops its identity
  const copy: HoverCard = { ...createHoverCard(plain), render: () => 'Another item' }
  expect(UncheckedAnchor).toBeDefined()
  expect(rowCard?.('A')?.render()).toBe('A')
  expect(copy.render()).toBe('Another item')
})
