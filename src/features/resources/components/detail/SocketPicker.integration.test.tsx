import { itemSlots, toItem, toAugmentSummary } from '../../queries/items'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { render } from '../../../../test/renderWithQueryClient'
import { apiFixture } from '../../../../test/apiFixture'
import { API_RESPONSE_ERROR, type ApiItemDetail, type ApiAugment } from '../../../../lib/api'

import collectiveResponse from '../../queries/fixtures/item-legendary-collective-sight.json'
import untoldResponse from '../../queries/fixtures/item-untold-crack-in-the-sky.json'
import grantOptions from '../../queries/fixtures/options-nearly-finished-socket-grant.json'
import purple from '../../queries/fixtures/augments-picker-purple.json'
import blue from '../../queries/fixtures/augments-picker-blue.json'
import defense from '../../queries/fixtures/augments-picker-blue-defense.json'
import { ItemDetailCard } from './ItemDetailCard'
import { EMPTY_SOCKET_PICKS, type SocketPicksInput } from './socketPicks'
import { useSocketPreview } from '../../hooks/useSocketPreview'
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
it('opens an augment picker on its ledger row, searches remotely, and keeps the card controlled', async () => {
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(
      async (request) =>
        new Response(
          JSON.stringify(new URL(String(request)).searchParams.get('q') ? defense : blue),
        ),
    )
  const item = toItem(apiFixture(collectiveResponse) as ApiItemDetail)
  const socket = itemSlots(item).find((socket) => socket.label === 'blue')!
  const key = `socket-${socket.sortOrder}`
  const input: Extract<
    SocketPicksInput,
    {
      kind: 'preview'
    }
  > = {
    kind: 'preview',
    picks: EMPTY_SOCKET_PICKS,
    choose: vi.fn(),
    chooseRecipe: vi.fn(),
    clear: vi.fn(),
    clearAll: vi.fn(),
  }
  const { container, rerender } = render(<ItemDetailCard item={item} socketPicks={input} />)
  const row = container.querySelector<HTMLElement>(`[data-row-key="${key}"]`)!
  await userEvent.click(row)
  const search = await screen.findByRole('searchbox')
  await screen.findByRole('button', {
    name: new RegExp(blue.augments[0].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
  })
  await userEvent.type(search, 'Defense')
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(
        ([request]) => new URL(String(request)).searchParams.get('q') === 'Defense',
      ),
    ).toBe(true),
  )
  const chosen = defense.augments[0]
  const choice = await screen.findByRole('button', {
    name: new RegExp(chosen.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
  })
  await userEvent.click(choice)
  const pick = {
    kind: 'augment' as const,
    augment: toAugmentSummary(apiFixture(chosen) as ApiAugment),
    recipePosition: 0,
  }
  expect(input.choose).toHaveBeenCalledWith(key, pick)
  expect(screen.queryByRole('searchbox')).toBeNull()
  expect(row).toHaveTextContent('Empty')
  expect(row).toHaveFocus()
  rerender(<ItemDetailCard item={item} socketPicks={{ ...input, picks: new Map([[key, pick]]) }} />)
  expect(row).toHaveTextContent(chosen.name)
  await userEvent.click(row)
  await screen.findByRole('searchbox')
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('searchbox')).toBeNull()
  expect(row).toHaveFocus()
})
it('chooses in a granted socket through its label and removes its pick when the parent is cleared', async () => {
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(
      async (input) =>
        new Response(
          JSON.stringify(
            new URL(String(input)).pathname.endsWith('/options') ? grantOptions : purple,
          ),
        ),
    )
  const item = toItem(apiFixture(untoldResponse) as ApiItemDetail)
  const socket = itemSlots(item).find((socket) =>
    socket.options.some((option) => option.grantedSockets.length),
  )!
  const position = socket.options.findIndex((option) => option.grantedSockets.length)
  const option = socket.options[position]
  const key = `socket-${socket.sortOrder}`
  function Preview(): React.JSX.Element {
    const input = useSocketPreview(
      new Map([[key, { kind: 'option', position, option, recipePosition: 0 }]]),
    )
    return <ItemDetailCard item={item} socketPicks={input} />
  }
  const { container } = render(<Preview />)
  const grant = container.querySelector<HTMLElement>(`[data-row-key="${key}/grant-0"]`)!
  await userEvent.click(grant)
  const choice = await screen.findByRole('button', { name: new RegExp(purple.augments[0].name) })
  await userEvent.click(choice)
  expect(grant).toHaveTextContent(purple.augments[0].name)
  expect(fetch).toHaveBeenCalledOnce()
  const request = new URL(String(fetch.mock.calls[0][0]))
  expect(request.pathname).toBe('/v1/augments')
  expect(request.searchParams.get('slot')).toBe(option.grantedSockets[0].label)
  await userEvent.click(container.querySelector<HTMLElement>(`[data-row-key="${key}"]`)!)
  await userEvent.click(await screen.findByRole('button', { name: 'Clear' }))
  expect(container.querySelector(`[data-row-key="${key}/grant-0"]`)).toBeNull()
  expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()
  expect(fetch).toHaveBeenCalledTimes(2)
})
it('shows and logs an incomplete response rather than displaying a partial choice list', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ ...blue, total: 3, augments: blue.augments.slice(0, 2) })),
  )
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const item = toItem(apiFixture(collectiveResponse) as ApiItemDetail)
  function Preview(): React.JSX.Element {
    const input = useSocketPreview()
    return <ItemDetailCard item={item} socketPicks={input} />
  }
  const { container } = render(<Preview />)
  const socket = itemSlots(item).find((socket) => socket.label === 'blue')!
  await userEvent.click(
    container.querySelector<HTMLElement>(`[data-row-key="socket-${socket.sortOrder}"]`)!,
  )
  await screen.findByRole('button', { name: 'Retry' })
  expect(container.querySelectorAll('.resources-socket-choice')).toHaveLength(0)
  expect(screen.getByText('Something went wrong on our side.')).toBeVisible()
  expect(log).toHaveBeenCalledWith(expect.objectContaining({ kind: API_RESPONSE_ERROR }))
})
