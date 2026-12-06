import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider, skipToken } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { apiFixture } from '../../../test/apiFixture'
import type { ApiItemDetail } from '../../../lib/api'
import { toItem } from './items'
import { itemSlotRows } from '../components/detail/effectRows'
import slavelords from './fixtures/item-legendary-symbol-of-the-slave-lords.json'
import chime from './fixtures/item-epic-blasting-chime.json'
import dinosaur from './fixtures/item-dinosaur-bone-belt.json'
import prismatic from './fixtures/item-prismatic-cloak-blue-level-26.json'
import blue from './fixtures/augments-picker-blue.json'
import defense from './fixtures/augments-picker-blue-defense.json'
import { socketChoicesQueryOptions, useSocketChoices } from './useSocketChoices'
import type { SocketChoiceAddress } from './socketChoices'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it.each([slavelords, chime, dinosaur, prismatic])(
  'gives every current slot on $name its list source',
  (capture) => {
    const item = toItem(apiFixture(capture) as ApiItemDetail)
    const rows = itemSlotRows(item).filter((row) => row.socket)
    for (const row of rows) {
      const options = socketChoicesQueryOptions(row.socket!.choiceAddress)
      expect(options.queryFn).not.toBe(skipToken)
    }
  },
)

it('keeps one socket’s previous search results, caches searches, and never carries them to another socket', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }): ReactNode => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  let finishSearch: ((response: Response) => void) | undefined
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
    const query = new URL(String(request)).searchParams
    if (query.get('slot') === 'purple') return new Promise(() => {})
    if (query.get('q'))
      return new Promise((resolve) => {
        finishSearch = resolve
      })
    return new Response(JSON.stringify(blue))
  })
  const address: SocketChoiceAddress = { kind: 'augment', slotLabel: 'blue', systemSlug: null }
  const { result, rerender } = renderHook(
    ({ address, query }) => useSocketChoices(address, query),
    { wrapper, initialProps: { address, query: '' } },
  )
  await waitFor(() => expect(result.current.data).toHaveLength(blue.augments.length))
  rerender({ address, query: 'Defense' })
  await waitFor(() => expect(finishSearch).toBeDefined())
  expect(result.current.isPlaceholderData).toBe(true)
  expect(result.current.data).toHaveLength(blue.augments.length)
  await act(async () => finishSearch!(new Response(JSON.stringify(defense))))
  await waitFor(() => expect(result.current.data).toHaveLength(defense.augments.length))
  rerender({ address, query: '' })
  expect(result.current.data).toHaveLength(blue.augments.length)
  expect(fetch).toHaveBeenCalledTimes(2)
  rerender({ address: { ...address, slotLabel: 'purple' }, query: '' })
  expect(result.current.data).toBeUndefined()
  expect(result.current.isPlaceholderData).toBe(false)
})
