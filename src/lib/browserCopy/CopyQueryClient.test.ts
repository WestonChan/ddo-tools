import { afterEach, expect, it, vi } from 'vitest'
import {
  InfiniteQueryObserver,
  onlineManager,
  QueryObserver,
  skipToken,
} from '@tanstack/react-query'
import { answerFromServer, chooseAnswerSource, type AnswerSource } from '../api/answerSource'
import { fetchApiJson } from '../api/client'
import { CopyQueryClient } from './CopyQueryClient'
import { reportAnswerer } from './copyReport'

const isOnScreenByPath = new Map<string, () => boolean>()
const answerSource = vi.fn<AnswerSource>((url, _request, isAnswerOnScreen) => {
  isOnScreenByPath.set(new URL(url).pathname, isAnswerOnScreen)
  return Promise.resolve(Response.json({ url }))
})

afterEach(() => {
  chooseAnswerSource(() => answerFromServer)
  isOnScreenByPath.clear()
  answerSource.mockClear()
  onlineManager.setOnline(true)
  reportAnswerer({ kind: 'server', problem: null, detail: null })
})

function isOnScreen(path: string): boolean | undefined {
  return isOnScreenByPath.get(path)?.()
}

it('says which requests are for the screen, as it is when the copy asks', async () => {
  chooseAnswerSource(() => Promise.resolve(answerSource))
  const queryClient = new CopyQueryClient()
  const listOptions = { queryKey: ['items'], queryFn: () => fetchApiJson('/v1/items') }
  const packOptions = { queryKey: ['packs'], queryFn: () => fetchApiJson('/v1/adventure-packs') }
  const stopShowingList = new QueryObserver(queryClient, listOptions).subscribe(() => {})
  await queryClient.prefetchQuery(packOptions)
  await vi.waitFor(() => expect(queryClient.getQueryData(['items'])).toBeDefined())
  expect(isOnScreen('/v1/items')).toBe(true)
  expect(isOnScreen('/v1/adventure-packs')).toBe(false)

  const stopShowingPacks = new QueryObserver(queryClient, packOptions).subscribe(() => {})
  stopShowingList()
  expect(isOnScreen('/v1/items')).toBe(false)
  expect(isOnScreen('/v1/adventure-packs')).toBe(true)
  stopShowingPacks()
})

it('speaks for the pages of an endless list too', async () => {
  chooseAnswerSource(() => answerSource)
  const queryClient = new CopyQueryClient()
  const observer = new InfiniteQueryObserver(queryClient, {
    queryKey: ['augments'],
    queryFn: () => fetchApiJson('/v1/augments'),
    initialPageParam: 0,
    getNextPageParam: () => 1,
  })
  const stopShowing = observer.subscribe(() => {})
  await vi.waitFor(() => expect(observer.getCurrentResult().isSuccess).toBe(true))
  expect(isOnScreen('/v1/augments')).toBe(true)
  stopShowing()
})

it('hands on what the query function is given and returns, and leaves a skipped query alone', async () => {
  const queryClient = new CopyQueryClient()
  const queryFn = vi.fn(({ queryKey }: { queryKey: readonly unknown[] }) =>
    Promise.resolve(queryKey[1]),
  )
  await expect(queryClient.fetchQuery({ queryKey: ['item', 'ring'], queryFn })).resolves.toBe(
    'ring',
  )
  expect(queryFn).toHaveBeenCalledOnce()
  expect(
    queryClient.defaultQueryOptions({ queryKey: ['skipped'], queryFn: skipToken }).queryFn,
  ).toBe(skipToken)
})

function mountedQueryClient(): CopyQueryClient {
  const queryClient = new CopyQueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  })
  queryClient.mount()
  return queryClient
}

const askForPage = vi.fn(({ pageParam }: { pageParam: number }) => Promise.resolve(pageParam))
const pagesOptions = {
  queryKey: ['items'],
  queryFn: askForPage,
  initialPageParam: 0,
  getNextPageParam: (_lastPage: number, pages: number[]) => pages.length,
}

it('holds a further page back while the server answers and is offline, and asks for that page alone', async () => {
  askForPage.mockClear()
  const queryClient = mountedQueryClient()
  const observer = new InfiniteQueryObserver(queryClient, pagesOptions)
  const stopShowing = observer.subscribe(() => {})
  await vi.waitFor(() => expect(observer.getCurrentResult().data?.pages).toEqual([0]))

  onlineManager.setOnline(false)
  void observer.fetchNextPage()
  expect(observer.getCurrentResult().fetchStatus).toBe('paused')
  expect(askForPage).toHaveBeenCalledTimes(1)

  onlineManager.setOnline(true)
  await vi.waitFor(() => expect(observer.getCurrentResult().data?.pages).toEqual([0, 1]))
  expect(askForPage).toHaveBeenCalledTimes(2)
  stopShowing()
  queryClient.unmount()
})

it('asks an open copy without waiting for a connection, and nothing again when it returns', async () => {
  askForPage.mockClear()
  reportAnswerer({ kind: 'copy', version: { apiCommit: '18e528f', builtAt: '2026-12-25' } })
  onlineManager.setOnline(false)
  const queryClient = mountedQueryClient()
  const observer = new InfiniteQueryObserver(queryClient, pagesOptions)
  const stopShowing = observer.subscribe(() => {})
  await vi.waitFor(() => expect(observer.getCurrentResult().data?.pages).toEqual([0]))
  onlineManager.setOnline(true)
  await Promise.resolve()
  expect(observer.getCurrentResult().fetchStatus).toBe('idle')
  expect(askForPage).toHaveBeenCalledTimes(1)
  stopShowing()
  queryClient.unmount()
})
