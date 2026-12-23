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
import greensteel from '../../queries/fixtures/item-legendary-green-steel-bastard-sword.json'
import tierOne from '../../queries/fixtures/augments-legendary-greensteel-tier-one.json'
import { ItemDetailCard, ItemHoverCard } from './ItemDetailCard'
import type { SocketPicks, SocketPick } from './socketPicks'
import { createCostLine } from '../../../../lib/costLine'
import { gallerySlug } from '../../dev/galleryItems'
import { useSocketPreview } from '../../hooks/useSocketPreview'
import type { JSX } from 'react'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
afterEach(cleanup)

it.each([ItemDetailCard, ItemHoverCard])(
  'shows Total first and opens every captured upgrade from the more line in %s',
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
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const section = container.querySelector('[data-section-key="cost-to-craft"]')!
    expect(section.querySelector('.resources-craft-total')).toHaveTextContent('Total')
    fireEvent.click(
      within(section as HTMLElement).getByRole('button', { name: /more ingredient|Show recipes/ }),
    )
    const rows = [...section.querySelectorAll('.resources-craft-pick')]
    expect(rows).toHaveLength(item.craftingSlots.length)
    for (let index = 0; index < chime.crafting_slots.length; index++) {
      const recipe = chime.crafting_slots[index].options[0].crafting[0]
      expect(rows[index]).toHaveTextContent(
        `${item.craftingSlots[index].name} · ${item.craftingSlots[index].options[0].name}`,
      )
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
    expect(
      [...section.querySelectorAll('.resources-craft-total .cost-line')].map(
        (line) => line.textContent,
      ),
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
  expect(container.querySelectorAll('.resources-craft-cost .resources-craft-pick')).toHaveLength(1)
  expect(container.querySelector('.resources-craft-total')).toBeNull()
  expect(container.querySelector('.resources-craft-cost-more')).toBeNull()
})

for (const pickCount of [1, 2, 3]) {
  it.each([5, 6, 7])(
    `shows the first five of %i ingredients for ${pickCount} picks`,
    (ingredientCount) => {
      const item = toItem(apiFixture(chime) as ApiItemDetail)
      const template = item.craftingSlots[0]
      const costLines = Array.from({ length: ingredientCount }, (_, index) =>
        createCostLine(
          'ingredient',
          gallerySlug(`cost-${index}`),
          `Ingredient ${index}`,
          index + 1,
        ),
      )
      const slots = Array.from({ length: pickCount }, (_, index) => ({
        ...template,
        sortOrder: index,
        name: `Tier ${index + 1}`,
        options: [
          { ...template.options[0], recipes: [{ ...template.options[0].recipes[0], costLines }] },
        ],
      }))
      const picks: SocketPicks = new Map(
        slots.map((slot) => [
          `socket-${slot.sortOrder}`,
          { kind: 'option', option: slot.options[0], position: 0, recipePosition: 0 },
        ]),
      )
      const { container } = render(
        <ItemDetailCard
          item={{ ...item, craftingSlots: slots }}
          socketPicks={{ kind: 'readonly', picks }}
        />,
      )
      const section = container.querySelector('[data-section-key="cost-to-craft"]')!
      const heading = within(section as HTMLElement).getByRole('button', {
        name: `Cost to craft ${pickCount} ${pickCount === 1 ? 'pick' : 'picks'}`,
      })
      if (pickCount === 1) {
        expect(section.querySelector('.resources-craft-total')).toBeNull()
        expect(section.querySelector('.resources-craft-cost-more')).toBeNull()
        expect(section.querySelectorAll('.cost-line')).toHaveLength(ingredientCount)
        return
      }
      expect(section.querySelectorAll('.resources-craft-total .cost-line')).toHaveLength(5)
      expect(section.querySelectorAll('.resources-craft-pick')).toHaveLength(0)
      const more = within(section as HTMLElement).getByRole('button', {
        name:
          ingredientCount === 5
            ? 'Show recipes'
            : `${ingredientCount - 5} more ${ingredientCount === 6 ? 'ingredient' : 'ingredients'} and recipes`,
      })
      fireEvent.click(more)
      expect(more).toHaveAccessibleName('Show less')
      expect(more).toHaveAttribute('aria-expanded', 'true')
      expect(section.querySelectorAll('.resources-craft-total .cost-line')).toHaveLength(
        ingredientCount,
      )
      expect(section.querySelectorAll('.resources-craft-pick')).toHaveLength(pickCount)
      fireEvent.click(more)
      expect(section.querySelectorAll('.resources-craft-pick')).toHaveLength(0)
      fireEvent.click(heading)
      expect(heading).toHaveAccessibleName(
        `Cost to craft ${pickCount} picks · ${ingredientCount} ingredients`,
      )
    },
  )
}

it.each([false, true])('uses native recipe radios, disabled when read-only: %s', (isReadonly) => {
  const item = toItem(apiFixture(greensteel) as ApiItemDetail)
  const captured = tierOne.augments.find((augment) => augment.crafting.length > 1)!
  const socket = item.craftingSlots.find((slot) => captured.slots.includes(slot.label))!
  const augment = toAugmentSummary(apiFixture(captured) as ApiAugment)
  function Preview(): JSX.Element {
    const input = useSocketPreview(
      new Map([[`socket-${socket.sortOrder}`, { kind: 'augment', augment, recipePosition: 0 }]]),
    )
    return (
      <ItemDetailCard
        item={item}
        socketPicks={isReadonly ? { kind: 'readonly', picks: input.picks } : input}
      />
    )
  }
  const { container } = render(<Preview />)
  const radios = screen.getAllByRole('radio')
  expect(radios.length).toBeGreaterThan(1)
  expect(radios[0]).toBeChecked()
  for (const radio of radios) expect(radio).toHaveProperty('disabled', isReadonly)
  if (!isReadonly) {
    fireEvent.click(radios[1])
    expect(radios[1]).toBeChecked()
    const active = container.querySelector('.resources-craft-recipe-cost[data-active="true"]')!
    expect([...active.querySelectorAll('.cost-line')].map((line) => line.textContent)).toEqual(
      augment.recipes[1].costLines.map((line) => `${line.quantity} × ${line.name}`),
    )
  }
})
