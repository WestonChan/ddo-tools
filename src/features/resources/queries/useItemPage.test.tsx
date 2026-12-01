import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { slugFromPathSegment } from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import capturedTwoSetItemResponse from './fixtures/item-barbettes-bracers.json'
import capturedNoSetItemResponse from './fixtures/item-stolen-necklace-level-25.json'
import {
  useItemPage,
  useFittingAugmentsBySlotLabel,
  useAdventurePack,
  useItem,
  useSet,
  prefetchItemCard,
  isItemCardReady,
  setDetailQueryOptions,
} from './useItems'
import { DEFAULT_ITEM_MATCH_SOURCES, EMPTY_ITEM_FILTERS } from './itemList'
import adventurePackResponse from './fixtures/adventure-pack-magic-of-myth-drannor.json'
import capturedRingResponse from './fixtures/item-adversion.json'
import capturedSetResponse from './fixtures/set-adherent-of-the-mists-set-heroic.json'

const capturedTwoSetItem = apiFixture(capturedTwoSetItemResponse)
const capturedNoSetItem = apiFixture(capturedNoSetItemResponse)
const adventurePack = apiFixture(adventurePackResponse)
const capturedRing = apiFixture(capturedRingResponse)
const capturedSet = apiFixture(capturedSetResponse)

function apiPage(name: string, total = 1): Response {
  return new Response(
    JSON.stringify({
      total,
      limit: 200,
      offset: 0,
      items: [
        {
          slug: slugFromPathSegment('test-1')!,
          name,
          slot: 'Trinket',
          category: 'Jewelry',
          item_type: null,
          minimum_level: 20,
          enhancement_bonus: null,
          icon: null,
          pack: 'Vault of Night',
          is_raid: false,
          is_rare: false,
          is_legacy: false,
        },
      ],
    }),
    { status: 200 },
  )
}

function QueryWrapper({ children }: { children: ReactNode }): ReactNode {
  const [queryClient] = useState(() => new QueryClient())
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

afterEach(() => vi.restoreAllMocks())

it('prefetches an item and its set through the same queries rendered by the card', async () => {
  let releaseSetResponse!: () => void
  const setResponseReady = new Promise<Response>((resolve) => {
    releaseSetResponse = () =>
      resolve(new Response(JSON.stringify({ total: 1, limit: 50, offset: 0, sets: [capturedSet] })))
  })
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
    const path = new URL(String(request)).pathname
    return path === '/v1/items'
      ? Promise.resolve(
          new Response(JSON.stringify({ total: 1, limit: 50, offset: 0, items: [capturedRing] })),
        )
      : setResponseReady
  })
  const queryClient = new QueryClient()
  expect(isItemCardReady(queryClient, capturedRing.slug)).toBe(false)
  const prefetchedItemCard = prefetchItemCard(queryClient, capturedRing.slug)
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
  const settled = vi.fn()
  void prefetchedItemCard.then(settled)
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(settled).not.toHaveBeenCalled()
  expect(isItemCardReady(queryClient, capturedRing.slug)).toBe(false)
  expect(
    queryClient.getQueryState(setDetailQueryOptions(capturedSet.slug).queryKey)?.status,
  ).not.toBe('success')
  releaseSetResponse()
  await prefetchedItemCard
  expect(settled).toHaveBeenCalledOnce()
  await waitFor(() =>
    expect(
      queryClient.getQueryState(setDetailQueryOptions(capturedSet.slug).queryKey)?.status,
    ).toBe('success'),
  )
  expect(isItemCardReady(queryClient, capturedRing.slug)).toBe(true)
  function CardQueryWrapper({ children }: { children: ReactNode }): ReactNode {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
  const item = renderHook(() => useItem(capturedRing.slug), { wrapper: CardQueryWrapper })
  const set = renderHook(() => useSet(capturedSet.slug), { wrapper: CardQueryWrapper })
  expect(item.result.current.data?.name).toBe(capturedRing.name)
  expect(set.result.current.data?.name).toBe(capturedSet.name)
  expect(fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
    '/v1/items',
    '/v1/sets',
  ])
})

it('keeps a single-detail fallback error for the card without another request on mount', async () => {
  const fetchMock = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response('Missing item', { status: 404 }))
  const queryClient = new QueryClient()
  await expect(prefetchItemCard(queryClient, capturedRing.slug)).rejects.toThrow()
  expect(isItemCardReady(queryClient, capturedRing.slug)).toBe(true)
  function ErrorQueryWrapper({ children }: { children: ReactNode }): ReactNode {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
  const item = renderHook(() => useItem(capturedRing.slug), { wrapper: ErrorQueryWrapper })
  expect(item.result.current.error).not.toBeNull()
  expect(fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
    '/v1/items',
    `/v1/items/${capturedRing.slug}`,
  ])
})

it('fetches only the opened socket label and reuses it after closing', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ augments: [], total: 0, limit: 10000, offset: 0 }), {
      status: 200,
    }),
  )
  const { rerender } = renderHook(({ label }) => useFittingAugmentsBySlotLabel(label), {
    initialProps: { label: null as string | null },
    wrapper: QueryWrapper,
  })
  expect(fetchMock).not.toHaveBeenCalled()
  rerender({ label: 'red' })
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
  rerender({ label: null })
  rerender({ label: 'red' })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  rerender({ label: 'sun' })
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
  expect(
    fetchMock.mock.calls.map(([url]) => new URL(String(url)).searchParams.get('slot')),
  ).toEqual(['red', 'sun'])
})

it('reopens a cached source card without a second request', async () => {
  const fetchMock = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(adventurePack), { status: 200 }))
  const queryClient = new QueryClient()
  function CachedWrapper({ children }: { children: ReactNode }): ReactNode {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
  const first = renderHook(() => useAdventurePack(slugFromPathSegment('test-2')!), {
    wrapper: CachedWrapper,
  })
  await waitFor(() => expect(first.result.current.data?.name).toBe('Magic of Myth Drannor'))
  first.unmount()
  const second = renderHook(() => useAdventurePack(slugFromPathSegment('test-2')!), {
    wrapper: CachedWrapper,
  })
  expect(second.result.current.data?.name).toBe('Magic of Myth Drannor')
  expect(fetchMock).toHaveBeenCalledOnce()
})

describe('useItemPage', () => {
  it('requests 200 rows per page, appends in API order, and restarts on sort', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const params = new URL(String(request)).searchParams
      const offset = Number(params.get('offset'))
      return Promise.resolve(apiPage(`${params.get('sort') ?? 'default'} at ${offset}`, 201))
    })
    const { result, rerender } = renderHook(
      ({ sort }) => useItemPage(EMPTY_ITEM_FILTERS, '', DEFAULT_ITEM_MATCH_SOURCES, sort),
      {
        initialProps: { sort: null as { key: string; direction: 'asc' | 'desc' } | null },
        wrapper: QueryWrapper,
      },
    )
    await waitFor(() => expect(result.current.data?.pages[0].total).toBe(201))
    expect(new URL(String(fetchMock.mock.calls[0][0])).searchParams.get('limit')).toBe('200')
    expect(new URL(String(fetchMock.mock.calls[0][0])).searchParams.has('sort')).toBe(false)
    expect(result.current.hasNextPage).toBe(true)
    await result.current.fetchNextPage()
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(new URL(String(fetchMock.mock.calls[1][0])).searchParams.get('offset')).toBe('200')
    expect(result.current.data?.pages.map((page) => page.items[0].name)).toEqual([
      'default at 0',
      'default at 200',
    ])
    rerender({ sort: { key: 'ml', direction: 'desc' } })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    const sortedParams = new URL(String(fetchMock.mock.calls[2][0])).searchParams
    expect(sortedParams.getAll('sort')).toEqual(['-minimum_level', 'name'])
    expect(sortedParams.has('order')).toBe(false)
    expect(sortedParams.get('offset')).toBe('0')
  })
  it('makes one request per parameter set and keeps prior rows visible while the next page loads', async () => {
    let resolveNextPage: ((response: Response) => void) | undefined
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      const requestedUrl = new URL(String(url))
      if (requestedUrl.searchParams.has('rare')) {
        return new Promise<Response>((resolve) => {
          resolveNextPage = resolve
        })
      }
      return Promise.resolve(apiPage('Old item', 40))
    })
    const { result, rerender } = renderHook(
      ({ filters }) => useItemPage(filters, '', DEFAULT_ITEM_MATCH_SOURCES),
      {
        initialProps: { filters: EMPTY_ITEM_FILTERS },
        wrapper: QueryWrapper,
      },
    )
    await waitFor(() => expect(result.current.data?.pages[0].total).toBe(40))
    expect(fetchMock).toHaveBeenCalledOnce()
    rerender({ filters: { ...EMPTY_ITEM_FILTERS, isRareOnly: true } })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(result.current.data?.pages[0].items[0].name).toBe('Old item')
    expect(result.current.isPlaceholderData).toBe(true)
    expect(result.current.isFetching).toBe(true)
    expect(new URL(String(fetchMock.mock.calls[1][0])).searchParams.get('rare')).toBe('true')
    resolveNextPage?.(apiPage('New item', 5))
    await waitFor(() => expect(result.current.data?.pages[0].items[0].name).toBe('New item'))
    expect(result.current.data?.pages[0].total).toBe(5)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('ignores a late page from the previous filter query', async () => {
    let finishOldPage: ((response: Response) => void) | undefined
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const parameters = new URL(String(request)).searchParams
      if (parameters.has('rare')) return Promise.resolve(apiPage('Rare item'))
      if (parameters.get('offset') === '200') {
        return new Promise<Response>((resolve) => {
          finishOldPage = resolve
        })
      }
      return Promise.resolve(apiPage('Old item', 201))
    })
    const { result, rerender } = renderHook(
      ({ filters }) => useItemPage(filters, '', DEFAULT_ITEM_MATCH_SOURCES),
      {
        initialProps: { filters: EMPTY_ITEM_FILTERS },
        wrapper: QueryWrapper,
      },
    )
    await waitFor(() => expect(result.current.data?.pages[0].items[0].name).toBe('Old item'))
    void result.current.fetchNextPage()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    rerender({ filters: { ...EMPTY_ITEM_FILTERS, isRareOnly: true } })
    await waitFor(() => expect(result.current.data?.pages[0].items[0].name).toBe('Rare item'))
    finishOldPage?.(apiPage('Stale item', 201))
    expect(result.current.data?.pages.map((page) => page.items[0].name)).toEqual(['Rare item'])
  })

  it('does not request again for a match source without a bonus or set selection', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(apiPage('One item'))
    const { result, rerender } = renderHook(
      ({ matchSources }) => useItemPage(EMPTY_ITEM_FILTERS, '', matchSources),
      { initialProps: { matchSources: DEFAULT_ITEM_MATCH_SOURCES }, wrapper: QueryWrapper },
    )
    await waitFor(() => expect(result.current.data?.pages[0].total).toBe(1))
    rerender({
      matchSources: {
        includesSetBonuses: true,
        includesCraftingOptions: false,
        includesColorAugments: true,
      },
    })
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it.each([
    { name: '400', body: 'Unknown bonus', status: 400, kind: 'api-http' },
    {
      name: 'invalid envelope',
      body: JSON.stringify({ total: 0, limit: 200, offset: 0, augments: [] }),
      status: 200,
      kind: 'api-response',
    },
  ])('shows a $name error without a query retry', async ({ body, status, kind }) => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => Promise.resolve(new Response(body, { status })))
    const { result } = renderHook(
      () => useItemPage(EMPTY_ITEM_FILTERS, '', DEFAULT_ITEM_MATCH_SOURCES),
      {
        wrapper: QueryWrapper,
      },
    )
    await waitFor(() => expect(result.current.error).toMatchObject({ name: 'ApiError', kind }))
    expect(fetchMock).toHaveBeenCalledTimes(kind === 'api-response' ? 2 : 1)
  })

  it.each([
    { name: 'network failure', failure: () => Promise.reject(new TypeError('Network down')) },
    {
      name: '429',
      failure: () => Promise.resolve(new Response('Rate limited', { status: 429 })),
    },
  ])('retries a $name and recovers', async ({ failure }) => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementationOnce(failure)
      .mockResolvedValue(apiPage('Recovered item'))
    const { result } = renderHook(
      () => useItemPage(EMPTY_ITEM_FILTERS, '', DEFAULT_ITEM_MATCH_SOURCES),
      {
        wrapper: QueryWrapper,
      },
    )
    await waitFor(
      () => expect(result.current.data?.pages[0].items[0].name).toBe('Recovered item'),
      {
        timeout: 3500,
      },
    )
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

it('falls back after a failed set batch and keeps only the single-set errors for the card', async () => {
  const releases: Array<() => void> = []
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
    const path = new URL(String(request)).pathname
    return path === '/v1/items'
      ? Promise.resolve(
          new Response(
            JSON.stringify({ total: 1, limit: 50, offset: 0, items: [capturedTwoSetItem] }),
          ),
        )
      : new Promise<Response>((resolve) => {
          releases.push(() => resolve(new Response('Unavailable', { status: 500 })))
        })
  })
  const client = new QueryClient()
  const settled = vi.fn()
  const prefetch = prefetchItemCard(client, capturedTwoSetItem.slug).then(settled)
  await waitFor(() => expect(releases).toHaveLength(1))
  expect(fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
    '/v1/items',
    '/v1/sets',
  ])
  expect(isItemCardReady(client, capturedTwoSetItem.slug)).toBe(false)
  expect(settled).not.toHaveBeenCalled()
  const openedSets = Promise.allSettled(
    capturedTwoSetItem.sets.map((set) => client.fetchQuery(setDetailQueryOptions(set.slug))),
  )
  expect(releases).toHaveLength(1)
  releases[0]()
  await waitFor(() => expect(releases).toHaveLength(3))
  expect(fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
    '/v1/items',
    '/v1/sets',
    ...capturedTwoSetItem.sets.map((set) => `/v1/sets/${set.slug}`),
  ])
  for (const set of capturedTwoSetItem.sets) {
    expect(client.getQueryState(setDetailQueryOptions(set.slug).queryKey)?.error).toBeNull()
  }
  expect(isItemCardReady(client, capturedTwoSetItem.slug)).toBe(false)
  releases[1]()
  await waitFor(() =>
    expect(
      client.getQueryState(setDetailQueryOptions(capturedTwoSetItem.sets[0].slug).queryKey)?.status,
    ).toBe('error'),
  )
  expect(isItemCardReady(client, capturedTwoSetItem.slug)).toBe(false)
  expect(settled).not.toHaveBeenCalled()
  releases[2]()
  await prefetch
  await openedSets
  for (const set of capturedTwoSetItem.sets) {
    expect(client.getQueryState(setDetailQueryOptions(set.slug).queryKey)?.status).toBe('error')
  }
  expect(settled).toHaveBeenCalledOnce()
  await waitFor(() => expect(isItemCardReady(client, capturedTwoSetItem.slug)).toBe(true))
})

it('requests no sets for an item with none', async () => {
  const fetchMock = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(
      new Response(JSON.stringify({ total: 1, limit: 50, offset: 0, items: [capturedNoSetItem] })),
    )
  const client = new QueryClient()
  await prefetchItemCard(client, capturedNoSetItem.slug)
  expect(capturedNoSetItem.sets).toEqual([])
  expect(fetchMock).toHaveBeenCalledOnce()
  expect(isItemCardReady(client, capturedNoSetItem.slug)).toBe(true)
})
