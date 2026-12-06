import { cleanup, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { render } from '../../../../test/renderWithQueryClient'
import { apiFixture } from '../../../../test/apiFixture'
import type { ApiItemDetail } from '../../../../lib/api'
import { toItem } from '../../queries/items'
import chime from '../../queries/fixtures/item-epic-blasting-chime.json'
import options from '../../queries/fixtures/options-vaults-blasting-chime.json'
import sonic from '../../queries/fixtures/options-vaults-blasting-chime-sonic.json'
import { ItemDetailCard, ItemHoverCard } from './ItemDetailCard'
import type { SocketPick } from './socketPicks'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it.each([ItemDetailCard, ItemHoverCard])(
  'highlights a picked option from its current list evidence in %s',
  async (Card) => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(
        async (input) =>
          new Response(
            JSON.stringify(new URL(String(input)).searchParams.has('bonus') ? sonic : options),
          ),
      )
    const item = toItem(apiFixture(chime) as ApiItemDetail)
    const slot = item.craftingSlots[0]
    const captured = sonic.options[0]
    const key = `socket-${slot.sortOrder}`
    const pick: SocketPick = {
      kind: 'option',
      position: captured.position,
      option: slot.options[captured.position],
      recipePosition: 0,
    }
    const props = {
      item,
      socketPicks: { kind: 'readonly' as const, picks: new Map([[key, pick]]) },
    }
    const { container, rerender } = render(
      <Card {...props} matchParameters={{ bonus: ['Sonic Spell Lore'], include_crafting: true }} />,
    )
    await waitFor(() => expect(container).toHaveTextContent('Matches your Bonuses filter'))
    for (let position = 0; position < captured.effects.length; position++) {
      const row = container.querySelector(`[data-row-key="${key}/effect-${position}"]`)!
      expect(row.classList.contains('ledger-row--highlighted')).toBe(
        captured.matched.effects.includes(position),
      )
    }
    expect(fetch).toHaveBeenCalledTimes(2)
    rerender(
      <Card
        {...props}
        matchParameters={{ bonus: ['Sonic Spell Lore'], include_crafting: false }}
      />,
    )
    expect(container.querySelector('.ledger-row--highlighted')).toBeNull()
    expect(container).not.toHaveTextContent('Matches your Bonuses filter')
    expect(fetch).toHaveBeenCalledTimes(2)
  },
)
