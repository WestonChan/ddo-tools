import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient } from '@tanstack/react-query'
import { render } from '../../../../test/renderWithQueryClient'
import { apiFixture } from '../../../../test/apiFixture'
import { HoverCardProvider } from '../../../../components'
import { augmentSlotSymbol } from '../../../../lib/augmentSlotSymbol'
import type { ApiItemDetail, ApiAugment } from '../../../../lib/api'
import { toItem, toAugmentSummary } from '../../queries/items'
import collectiveSightResponse from '../../queries/fixtures/item-legendary-collective-sight.json'
import slaveLordsResponse from '../../queries/fixtures/item-legendary-symbol-of-the-slave-lords.json'
import scepterResponse from '../../queries/fixtures/item-magistrates-scepter-level-28.json'
import untoldResponse from '../../queries/fixtures/item-untold-crack-in-the-sky.json'
import gemResponse from '../../queries/fixtures/item-gem-of-many-facets.json'
import setAugmentsResponse from '../../queries/fixtures/augments-page-slavelords-set-bonus.json'
import { ItemDetailCard, ItemHoverCard } from './ItemDetailCard'
import { titleCasedSlotLabel } from './titleCasedSlotLabel'
import { itemSocketRows } from './effectRows'
import { effectRowHoverCard } from './effectRowHoverCard'

afterEach(cleanup)

const capturedItems = [
  collectiveSightResponse,
  slaveLordsResponse,
  scepterResponse,
  untoldResponse,
  gemResponse,
].map((response) => toItem(apiFixture(response) as ApiItemDetail))

describe.each([
  ['pane', ItemDetailCard],
  ['hover', ItemHoverCard],
] as const)('%s socket rows', (_, Card) => {
  it.each(capturedItems)(
    'places every socket of $name after its effects, outside the header',
    (item) => {
      const { container } = render(
        <HoverCardProvider>
          <Card item={item} />
        </HoverCardProvider>,
      )
      expect(container.querySelector('.detail-card__header')).not.toHaveTextContent('Augments')
      const section = container.querySelector<HTMLElement>('[data-section-key="enchantments"]')!
      const heading = within(section).getByText('Sockets')
      for (const socket of item.augmentSlots) {
        const displayName = titleCasedSlotLabel(socket.label)
        const name = `Empty ${displayName}${augmentSlotSymbol(socket.family, socket.label) ? ' Augment Slot' : ''}`
        const row = within(section).getByRole('row', {
          name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
        })
        expect(heading.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        expect(row).toHaveAttribute('data-row-key', `socket-${socket.sortOrder}`)
        expect(row.querySelector('.augment-slot-symbol') !== null).toBe(
          Boolean(augmentSlotSymbol(socket.family, socket.label)),
        )
        expect(within(row).queryByRole('button')).toBeNull()
        if (socket.optionSetSlug)
          expect(row.querySelector('.resources-socket-description')?.textContent).toBe(
            `${socket.options.length} ${socket.options.length === 1 ? 'choice' : 'choices'}`,
          )
      }
      expect(container.querySelector('.resources-augment-slots')).toBeNull()
      expect(container.querySelector('.resources-augment-candidates')).toBeNull()
    },
  )

  it('takes filled rows only from the picks input, with each multi-line choice kept together', () => {
    const item = capturedItems[2]
    const socket = item.augmentSlots.find((socket) =>
      socket.options.some((option) => option.effects.length > 1),
    )!
    const position = socket.options.findIndex((option) => option.effects.length > 1)
    const option = socket.options[position]
    const socketPicks = new Map([
      [
        `socket-${socket.sortOrder}`,
        { kind: 'option' as const, position, option, recipePosition: 0 },
      ],
    ])
    const { container, rerender } = render(<Card item={item} socketPicks={socketPicks} />)
    const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-row-key]'))
    const index = rows.findIndex((row) => row.dataset.rowKey === `socket-${socket.sortOrder}`)
    expect(rows[index]).toHaveTextContent(option.name)
    expect(rows[index]).toHaveTextContent(titleCasedSlotLabel(socket.label))
    for (const [position, effect] of option.effects.entries())
      expect(rows[index + position + 1]).toHaveTextContent(effect.name)
    expect(
      within(rows[index])
        .getAllByRole('cell')
        .slice(1)
        .map((cell) => cell.textContent),
    ).toEqual(['', ''])
    rerender(<Card item={item} />)
    expect(
      container.querySelector(`[data-row-key="socket-${socket.sortOrder}"]`),
    ).toHaveTextContent(`Empty ${titleCasedSlotLabel(socket.label)}`)
  })

  it('shows a set-bonus augment without adding a set band', () => {
    const item = capturedItems[1]
    const augment = toAugmentSummary(apiFixture(setAugmentsResponse).augments[0] as ApiAugment)
    const socket = item.augmentSlots.find((socket) => augment.slots.includes(socket.label))!
    const socketPicks = new Map([
      [`socket-${socket.sortOrder}`, { kind: 'augment' as const, augment, recipePosition: 0 }],
    ])
    const { container } = render(<Card item={item} socketPicks={socketPicks} />)
    const row = container.querySelector<HTMLElement>(`[data-row-key="socket-${socket.sortOrder}"]`)!
    expect(row).toHaveTextContent(augment.name)
    expect(
      within(row)
        .getAllByRole('cell')
        .slice(1)
        .map((cell) => cell.textContent),
    ).toEqual(['Set bonus', '—'])
    expect(container.querySelector('.resources-set-heading')).toBeNull()
  })

  it('places granted sockets directly after their granting choice and ignores orphaned picks', () => {
    const item = capturedItems[3]
    const socket = item.augmentSlots.find((socket) =>
      socket.options.some((option) => option.grantedSockets.length > 0),
    )!
    const position = socket.options.findIndex((option) => option.grantedSockets.length > 0)
    const option = socket.options[position]
    const key = `socket-${socket.sortOrder}`
    const socketPicks = new Map([
      [key, { kind: 'option' as const, position, option, recipePosition: 0 }],
    ])
    const { container, rerender } = render(<Card item={item} socketPicks={socketPicks} />)
    const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-row-key]'))
    const index = rows.findIndex((row) => row.dataset.rowKey === key)
    for (const [position, grant] of option.grantedSockets.entries()) {
      expect(rows[index + position + 1]).toHaveAttribute('data-row-key', `${key}/grant-${position}`)
      expect(rows[index + position + 1]).toHaveTextContent(
        `Empty ${titleCasedSlotLabel(grant.label)}`,
      )
    }
    rerender(
      <Card item={item} socketPicks={new Map([[`${key}/grant-0`, socketPicks.get(key)!]])} />,
    )
    expect(container.querySelector(`[data-row-key="${key}/grant-0"]`)).toBeNull()
  })

  it('shows sockets without effects, and omits the heading when there are no sockets', () => {
    const item = { ...capturedItems[0], effects: [], enhancementBonus: null }
    const { container, rerender } = render(<Card item={item} />)
    expect(container.querySelectorAll('[data-row-key^="socket-"]')).toHaveLength(
      item.augmentSlots.length,
    )
    rerender(<Card item={{ ...item, augmentSlots: [] }} />)
    expect(container.querySelector('[data-section-key="enchantments"]')).toBeNull()
  })

  it('reports an empty option set only when the item serves one', () => {
    const socket = capturedItems[0].augmentSlots.find((socket) => socket.optionSetSlug)!
    const item = { ...capturedItems[0], augmentSlots: [{ ...socket, options: [] }] }
    const { container } = render(<Card item={item} />)
    expect(
      container.querySelector(`[data-row-key="socket-${socket.sortOrder}"]`),
    ).toHaveTextContent('No choices served')
  })
})

it('keeps the shipped symbol order, repeated symbols and original word order', () => {
  const inputLabels = [
    ['crafting', 'crafting: variant'],
    ['standard', 'sun'],
    ['standard', 'blue'],
    ['dino', 'isle of dread: set bonus'],
    ['dino', 'isle of dread: artifact fang'],
    ['standard', 'red'],
    ['lamordia', 'lamordia: melancholic'],
    ['standard', 'moon'],
    ['standard', 'colorless'],
    ['standard', 'orange'],
    ['standard', 'purple'],
    ['standard', 'green'],
    ['standard', 'yellow'],
  ]
  const item = {
    ...capturedItems[0],
    augmentSlots: inputLabels.map(([family, label], sortOrder) => ({
      ...capturedItems[0].augmentSlots[0],
      family,
      label,
      sortOrder,
    })),
  }
  expect(
    itemSocketRows(item)
      .slice(1)
      .map((row) => row.key),
  ).toEqual([2, 5, 12, 11, 10, 9, 8, 1, 7, 3, 4, 0, 6].map((position) => `socket-${position}`))
})

it('opens the augment card for an augment pick and effect cards for option lines only', () => {
  const queryClient = new QueryClient()
  const item = capturedItems[1]
  const augment = toAugmentSummary(apiFixture(setAugmentsResponse).augments[0] as ApiAugment)
  const socket = item.augmentSlots.find((socket) => augment.slots.includes(socket.label))!
  const key = `socket-${socket.sortOrder}`
  const rows = itemSocketRows(
    item,
    new Map([[key, { kind: 'augment', augment, recipePosition: 0 }]]),
  )
  expect(
    effectRowHoverCard(
      rows.find((row) => row.key === key)!,
      queryClient,
    )?.kind,
  ).toBe('augment')
  for (const row of itemSocketRows(item)) expect(effectRowHoverCard(row, queryClient)).toBeNull()
  const optionItem = capturedItems[2]
  for (const socket of optionItem.augmentSlots) {
    for (const [position, option] of socket.options.entries()) {
      const rows = itemSocketRows(
        optionItem,
        new Map([
          [`socket-${socket.sortOrder}`, { kind: 'option', position, option, recipePosition: 0 }],
        ]),
      )
      for (const row of rows)
        expect(effectRowHoverCard(row, queryClient)?.kind ?? null).toBe(
          row.effect ? 'enchantment' : null,
        )
    }
  }
})

it('preserves socket and multi-line choice order when a ledger column is sorted', async () => {
  const item = capturedItems[2]
  const socket = item.augmentSlots.find((socket) =>
    socket.options.some((option) => option.effects.length > 1),
  )!
  const position = socket.options.findIndex((option) => option.effects.length > 1)
  const option = socket.options[position]
  const { container } = render(
    <ItemDetailCard
      item={item}
      socketPicks={
        new Map([
          [`socket-${socket.sortOrder}`, { kind: 'option', position, option, recipePosition: 0 }],
        ])
      }
    />,
  )
  const keys = (): (string | null)[] =>
    Array.from(container.querySelectorAll('[data-row-key^="socket-"]'), (row) =>
      row.getAttribute('data-row-key'),
    )
  const originalKeys = keys()
  expect(originalKeys).toHaveLength(item.augmentSlots.length + option.effects.length)
  for (const header of within(container).getAllByRole('columnheader')) {
    await userEvent.click(header)
    expect(keys()).toEqual(originalKeys)
    await userEvent.click(header)
    expect(keys()).toEqual(originalKeys)
  }
})
