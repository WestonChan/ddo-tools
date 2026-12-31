import { cleanup, waitFor, within, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { JSX } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { render } from '../../../../test/renderWithQueryClient'
import { apiFixture } from '../../../../test/apiFixture'
import type { ApiItemDetail } from '../../../../lib/api'
import { toItem } from '../../queries/items'
import chime from '../../queries/fixtures/item-epic-blasting-chime.json'
import options from '../../queries/fixtures/options-vaults-blasting-chime.json'
import sonic from '../../queries/fixtures/options-vaults-blasting-chime-sonic.json'
import slaveLords from '../../queries/fixtures/item-legendary-symbol-of-the-slave-lords.json'
import slaveLordsAugments from '../../queries/fixtures/augments-page-slavelords-set-bonus.json'
import constitution from '../../queries/fixtures/augments-slavelords-constitution.json'
import endurance from '../../queries/fixtures/augments-slavelords-endurance.json'
import { useSocketPreview } from '../../hooks/useSocketPreview'
import { ItemDetailCard, ItemHoverCard } from './ItemDetailCard'
import type { SocketPick } from './socketPicks'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('keeps the picker Bonus and Set marks after choosing in both item cards', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const parameters = new URL(String(input)).searchParams
    return new Response(
      JSON.stringify(
        parameters.has('bonus')
          ? constitution
          : parameters.has('set')
            ? endurance
            : slaveLordsAugments,
      ),
    )
  })
  const item = toItem(apiFixture(slaveLords) as ApiItemDetail)
  const captured = endurance.augments[0]
  const matchingBonus = constitution.augments.find((augment) => augment.slug === captured.slug)!
  expect(matchingBonus.matched.set_tiers.length).toBeGreaterThan(0)
  expect(captured.matched.sets.length).toBeGreaterThan(0)
  const slot = item.craftingSlots.find((socket) => socket.slotTypeSlug === captured.slots[0].slug)!
  function Preview(): JSX.Element {
    const socketPicks = useSocketPreview()
    const props = {
      item,
      socketPicks,
      matchParameters: {
        bonus: ['Constitution'],
        set: [captured.matched.sets[0].name],
        include_crafting: true,
        include_set_bonuses: true,
      },
    }
    return (
      <>
        <div data-testid="pane">
          <ItemDetailCard {...props} />
        </div>
        <div data-testid="hover">
          <ItemHoverCard {...props} socketPicks={{ kind: 'readonly', picks: socketPicks.picks }} />
        </div>
      </>
    )
  }
  const { container } = render(<Preview />)
  await userEvent.click(
    screen.getByTestId('pane').querySelector(`[data-row-key="socket-${slot.sortOrder}"]`)!,
  )
  const picker = await screen.findByRole('group', { name: /choices$/ })
  await waitFor(() => expect(picker.querySelector('mark')).toBeVisible())
  expect(within(picker).getAllByText('Constitution', { selector: 'mark' }).length).toBeGreaterThan(
    0,
  )
  await userEvent.click(within(picker).getByRole('button', { name: new RegExp(captured.name) }))
  await waitFor(() => expect(container.querySelector('.resources-socket-picker')).toBeNull())
  for (const variant of ['pane', 'hover']) {
    const card = screen.getByTestId(variant)
    const set = `[data-row-key="socket-${slot.sortOrder}/set-0"]`
    await waitFor(() => expect(card.querySelector(`${set} mark`)).toBeVisible())
    expect(card.querySelector(set)).toHaveTextContent(
      `${captured.matched.sets[0].name}: Constitution`,
    )
  }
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
    await waitFor(() =>
      expect(container.querySelector('.resources-effect-name mark')).toBeVisible(),
    )
    for (let position = 0; position < captured.effects.length; position++) {
      const row = container.querySelector(`[data-row-key="${key}/effect-${position}"]`)!
      expect(!!row.querySelector('mark')).toBe(captured.matched.effects.includes(position))
    }
    expect(fetch).toHaveBeenCalledTimes(2)
    rerender(
      <Card
        {...props}
        matchParameters={{ bonus: ['Sonic Spell Lore'], include_crafting: false }}
      />,
    )
    expect(container.querySelector('.ledger-row:has(mark)')).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(2)
  },
)
