import { cleanup, fireEvent } from '@testing-library/react'
import { render } from '../../../../test/renderWithQueryClient'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiFixture } from '../../../../test/apiFixture'
import type { ApiItemDetail } from '../../../../lib/api'
import { toItem } from '../../queries/items'
import chime from '../../queries/fixtures/item-epic-blasting-chime.json'
import dinosaur from '../../queries/fixtures/item-dinosaur-bone-belt.json'
import prismatic from '../../queries/fixtures/item-prismatic-cloak-blue-level-26.json'
import legacy from '../../queries/fixtures/item-3-combustion-scorched-bastard-sword.json'
import { ItemDetailCard, ItemHoverCard } from './ItemDetailCard'
import { SLOT_ROW_DECLARATIONS, itemSlotRows } from './effectRows'
import openapi from '../../../../lib/api/openapi/v1.json'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))

beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const itemCaptures = Object.entries(
  import.meta.glob<Record<string, unknown>>('../../queries/fixtures/item-*.json', {
    eager: true,
    import: 'default',
  }),
)
const materialLists = new Map(
  itemCaptures.filter(
    ([, capture]) =>
      Array.isArray(capture.item_materials) &&
      ['total', 'limit', 'offset'].every((key) => typeof capture[key] === 'number'),
  ),
)
const capturedItems = itemCaptures.filter(([path]) => !materialLists.has(path))

it('compares item details and leaves out only the captured materials lookup', () => {
  expect([...materialLists.keys()]).toEqual(['../../queries/fixtures/item-materials.json'])
  expect(capturedItems.length).toBeGreaterThan(0)
})

it.each(capturedItems)(
  'keeps every enchantment cell in the same order in the read-only hover card for %s',
  (_, capture) => {
    const item = toItem(apiFixture(capture) as unknown as ApiItemDetail)
    const cards = [ItemDetailCard, ItemHoverCard].map((Card) => {
      const { container } = render(<Card item={item} />)
      const section = container.querySelector('[data-section-key="enchantments"]')
      const more = section?.querySelector('.resources-effect-ledger .fold__control')
      if (more) fireEvent.click(more)
      const rows = [...(section?.querySelectorAll('.ledger-row') ?? [])]
      for (const row of rows) {
        expect(row).not.toHaveClass('ledger-row--actionable')
        if (!row.classList.contains('ledger-row--collapsible')) {
          expect(row).not.toHaveAttribute('aria-expanded')
          expect(row.querySelector('.fold-arrow')).toBeNull()
        }
      }
      return rows.map((row) => ({
        key: row.getAttribute('data-row-key'),
        cells: [...row.querySelectorAll('.ledger-cell')].map((cell) => cell.textContent),
        mark: row.querySelector('.ledger-start-gutter')?.innerHTML,
        endText: row.querySelector('.ledger-end-gutter')?.textContent,
      }))
    })
    expect(cards[1]).toEqual(cards[0])
  },
)

it('declares each served slot kind once', () => {
  expect(Object.keys(SLOT_ROW_DECLARATIONS).sort()).toEqual(
    [...openapi.components.schemas.SocketResponse.properties.kind.enum].sort(),
  )
})

it('keeps legacy crafting rows read-only with the served reason', () => {
  const item = toItem(apiFixture(legacy) as ApiItemDetail)
  for (const row of itemSlotRows(item).filter(
    (row) => row.socket?.definition.kind === 'crafting_slot',
  )) {
    expect(row.socket!.choiceAddress).toBeNull()
    expect(row.socket!.description).toBe(
      legacy.crafting_slots.find((slot) => `socket-${slot.sort_order}` === row.key)!
        .not_crafting_reason,
    )
  }
})

it.each([chime, dinosaur, prismatic, legacy])(
  'declares the same slot segments and rows in both cards for $name',
  (capture) => {
    const item = toItem(apiFixture(capture) as ApiItemDetail)
    const tables = [ItemDetailCard, ItemHoverCard].map((Card) => {
      const { container } = render(<Card item={item} />)
      const headings = [...container.querySelectorAll('.ledger-row--subheading')].map(
        (row) => row.textContent,
      )
      if (item.augmentSockets.length) expect(headings).toContain('Augment sockets')
      for (const slot of item.craftingSlots) {
        if (slot.craftingSystem) expect(headings).toContain(slot.craftingSystem.name)
        if (slot.notCraftingReason) expect(container).toHaveTextContent(slot.notCraftingReason)
        if (slot.name) expect(container).toHaveTextContent(slot.name)
      }
      if (item.randomEffects.length) expect(headings).toContain('Random effects')
      return [...container.querySelectorAll('[data-row-key^="socket-"]')].map(
        (row) => row.textContent,
      )
    })
    expect(tables[0]).toEqual(tables[1])
  },
)
