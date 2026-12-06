import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { render } from '../../../../test/renderWithQueryClient'
import { apiFixture } from '../../../../test/apiFixture'
import type { ApiItemDetail, ApiAugment } from '../../../../lib/api'
import { toItem, toAugmentSummary } from '../../queries/items'
import chime from '../../queries/fixtures/item-epic-blasting-chime.json'
import prismatic from '../../queries/fixtures/item-prismatic-cloak-blue-level-26.json'
import collective from '../../queries/fixtures/item-legendary-collective-sight.json'
import blue from '../../queries/fixtures/augments-picker-blue.json'
import { ItemDetailCard, ItemHoverCard } from './ItemDetailCard'
import type { SocketPicks, SocketPick } from './socketPicks'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
afterEach(cleanup)

it.each([ItemDetailCard, ItemHoverCard])(
  'totals the two captured upgrades, folded first, in %s',
  (Card) => {
    const item = toItem(apiFixture(chime) as ApiItemDetail)
    const picks: SocketPicks = new Map(
      item.craftingSlots.map((slot) => [
        `socket-${slot.sortOrder}`,
        { kind: 'option', position: 0, option: slot.options[0], recipePosition: 0 },
      ]),
    )
    const { container } = render(<Card item={item} socketPicks={{ kind: 'readonly', picks }} />)
    const toggle = screen.getByRole('button', { name: /Cost to craft/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    const section = container.querySelector('[data-section-key="cost-to-craft"]')!
    expect(section.querySelector('.cost-line-list')).toBeNull()
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const rows = [...section.querySelectorAll('.resources-item-source-row')]
    expect(rows).toHaveLength(item.craftingSlots.length + 1)
    for (let index = 0; index < chime.crafting_slots.length; index++) {
      const recipe = chime.crafting_slots[index].options[0].crafting[0]
      expect(rows[index]).toHaveTextContent(recipe.system)
      expect(
        [...rows[index].querySelectorAll('.cost-line')].map((line) => line.textContent),
      ).toEqual(recipe.cost.map((line) => `${line.quantity} × ${line.name}`))
      expect(within(rows[index] as HTMLElement).queryByRole('button')).toBeNull()
    }
    const expected = new Map<string, { quantity: number; name: string }>()
    for (const slot of chime.crafting_slots)
      for (const line of slot.options[0].crafting[0].cost) {
        const key = JSON.stringify([line.kind, line.slug])
        expected.set(key, {
          name: line.name,
          quantity: (expected.get(key)?.quantity ?? 0) + line.quantity,
        })
      }
    expect(rows.at(-1)).toHaveTextContent('Total')
    expect(
      [
        ...rows
          .at(-1)!
          .querySelectorAll('.resources-item-source-price > .cost-line-list > .cost-line'),
      ].map((line) => line.textContent),
    ).toEqual(
      [...expected.values()]
        .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
        .map((line) => `${line.quantity} × ${line.name}`),
    )
  },
)

it('has no cost section without picks or for a random-effect pick', () => {
  const item = toItem(apiFixture(prismatic) as ApiItemDetail)
  const { container, rerender } = render(<ItemDetailCard item={item} />)
  expect(container.querySelector('[data-section-key="cost-to-craft"]')).toBeNull()
  const slot = item.randomEffects[0]
  rerender(
    <ItemDetailCard
      item={item}
      socketPicks={{
        kind: 'readonly',
        picks: new Map([
          [
            `socket-${slot.sortOrder}`,
            { kind: 'option', option: slot.options[0], position: 0, recipePosition: 0 },
          ],
        ]),
      }}
    />,
  )
  expect(container.querySelector('[data-section-key="cost-to-craft"]')).toBeNull()
})

it('notes an unlinked fixed option even before another pick has a cost', () => {
  const item = toItem(apiFixture(collective) as ApiItemDetail)
  const slot = item.craftingSlots.find((slot) =>
    slot.options.some((option) => option.recipes.length === 0),
  )!
  const position = slot.options.findIndex((option) => option.recipes.length === 0)
  const option = slot.options[position]
  const picks = new Map<string, SocketPick>([
    [`socket-${slot.sortOrder}`, { kind: 'option', position, option, recipePosition: 0 }],
  ])
  const { container, rerender } = render(
    <ItemDetailCard item={item} socketPicks={{ kind: 'readonly', picks }} />,
  )
  fireEvent.click(screen.getByRole('button', { name: /Cost to craft/ }))
  expect(container.querySelector('.resources-craft-cost-note')).toHaveTextContent(
    `${option.name}: No cost listed.`,
  )
  expect(container.querySelector('.resources-craft-cost .cost-line-list')).toBeNull()
  const socket = item.augmentSockets.find((socket) => socket.label === 'blue')!
  const captured = blue.augments.find((augment) =>
    augment.crafting.some((recipe) => recipe.cost.length > 0),
  )!
  picks.set(`socket-${socket.sortOrder}`, {
    kind: 'augment',
    augment: toAugmentSummary(apiFixture(captured) as ApiAugment),
    recipePosition: 0,
  })
  rerender(<ItemDetailCard item={item} socketPicks={{ kind: 'readonly', picks: new Map(picks) }} />)
  expect(container.querySelector('.resources-craft-cost-note')).toHaveTextContent(
    `${option.name}: No cost listed.`,
  )
  expect(
    container.querySelectorAll('.resources-craft-cost .resources-item-source-row'),
  ).toHaveLength(2)
})
