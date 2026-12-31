import { itemSlots, toItem, toAugmentSummary } from '../../queries/items'
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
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
  const first = await screen.findByText(blue.augments[0].name)
  const firstChoice = first.closest('button')
  expect(firstChoice).toBeVisible()
  expect(firstChoice).toHaveRole('button')
  expect(firstChoice).toHaveAccessibleName(
    new RegExp(blue.augments[0].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
  )
  await userEvent.type(search, 'Defense')
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(
        ([request]) => new URL(String(request)).searchParams.get('q') === 'Defense',
      ),
    ).toBe(true),
  )
  await waitFor(() => expect(firstChoice).not.toBeInTheDocument())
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
it.each([false, true])(
  'clears a parent and its granted pick from the row with its list open: %s',
  async (isOpen) => {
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
      const input = useSocketPreview()
      return <ItemDetailCard item={item} socketPicks={input} />
    }
    const { container } = render(<Preview />)
    const parent = container.querySelector<HTMLElement>(`[data-row-key="${key}"]`)!
    await userEvent.click(parent)
    await userEvent.click(await screen.findByRole('button', { name: new RegExp(option.name) }))
    expect(parent).toHaveFocus()
    const grant = container.querySelector<HTMLElement>(`[data-row-key="${key}/grant-0"]`)!
    await userEvent.click(grant)
    const choice = await screen.findByRole('button', { name: new RegExp(purple.augments[0].name) })
    await userEvent.click(choice)
    expect(grant).toHaveTextContent(purple.augments[0].name)
    expect(fetch).toHaveBeenCalledTimes(2)
    const request = new URL(String(fetch.mock.calls[1][0]))
    expect(request.pathname).toBe('/v1/augments')
    expect(request.searchParams.get('slot')).toBe(option.grantedSockets[0].label)
    if (isOpen) {
      await userEvent.click(parent)
      await screen.findByRole('group', { name: /choices$/ })
    }
    act(() => parent.focus())
    await userEvent.tab()
    const clear = within(parent).getByRole('button', {
      name: `Clear ${socket.name}: ${option.name}`,
    })
    expect(clear).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(screen.queryByRole('group', { name: /choices$/ })).toBeNull()
    expect(parent).toHaveFocus()
    expect(parent).toHaveAttribute('aria-expanded', 'false')
    expect(within(parent).queryByRole('button', { name: /^Clear / })).toBeNull()
    expect(container.querySelector(`[data-row-key="${key}/grant-0"]`)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(2)
  },
)
async function openUncachedOptions(): Promise<{
  row: HTMLElement
  search: HTMLElement
  answer: (response: Response) => Promise<void>
}> {
  const answers: ((response: Response) => void)[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(
    () => new Promise((resolve) => answers.push(resolve)),
  )
  const item = toItem(apiFixture(untoldResponse) as ApiItemDetail)
  const opened = itemSlots(item).find(
    (slot) => slot.optionSetSlug === grantOptions.options[0].option_set.slug,
  )!
  function Preview(): React.JSX.Element {
    return <ItemDetailCard item={item} socketPicks={useSocketPreview()} />
  }
  const { container } = render(<Preview />)
  const row = container.querySelector<HTMLElement>(`[data-row-key="socket-${opened.sortOrder}"]`)!
  act(() => row.focus())
  await userEvent.keyboard('{Enter}')
  expect(screen.getByText('Loading choices…')).toBeVisible()
  const search = screen.getByRole('searchbox')
  expect(search).toHaveFocus()
  return {
    row,
    search,
    answer: async (response) => {
      await waitFor(() => expect(answers).toHaveLength(1))
      await act(async () => answers.pop()!(response))
    },
  }
}

const servedOptions = (): Response => new Response(JSON.stringify(grantOptions))

function firstOption(): Promise<HTMLElement> {
  const list = screen.getByRole('group', { name: /choices$/ })
  return within(list).findByRole('button', { name: new RegExp(grantOptions.options[0].name) })
}

it('keeps focus in option search until ArrowDown or Tab enters the choices', async () => {
  const { row, search, answer } = await openUncachedOptions()
  await answer(servedOptions())
  const choice = await firstOption()
  expect(search).toHaveFocus()
  await userEvent.keyboard('{ArrowDown}')
  expect(choice).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  expect(search).not.toBeInTheDocument()
  expect(row).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  const cachedChoice = await firstOption()
  expect(screen.getByRole('searchbox')).toHaveFocus()
  await userEvent.tab()
  expect(cachedChoice).toHaveFocus()
})

it('tabs from option search to Retry and keeps the retried choices keyboard reachable', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const { search, answer } = await openUncachedOptions()
  await answer(new Response(JSON.stringify({ ...grantOptions, total: grantOptions.total + 1 })))
  const retry = await screen.findByRole('button', { name: 'Retry' })
  expect(search).toHaveFocus()
  await userEvent.tab()
  expect(screen.getByRole('link', { name: 'Report a bug' })).toHaveFocus()
  await userEvent.tab()
  expect(retry).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  await answer(servedOptions())
  const choice = await firstOption()
  expect(search).toHaveFocus()
  await userEvent.tab()
  expect(choice).toHaveFocus()
})

it('does not pull focus back when the user leaves before the choices arrive', async () => {
  const { search, answer } = await openUncachedOptions()
  await userEvent.tab()
  expect(search).not.toBeInTheDocument()
  const next = document.activeElement
  expect(next).not.toBe(document.body)
  await answer(servedOptions())
  expect(next).toHaveFocus()
  expect(screen.queryByRole('group', { name: /choices$/ })).toBeNull()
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
