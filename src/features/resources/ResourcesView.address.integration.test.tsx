import { StrictMode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  type HistoryState,
  Link,
  type RegisteredRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { capturedRejection, capturedRequest } from '../../test/capturedAnswer'
import { slugFromPathSegment } from '../../lib/api'
import packs from '../../lib/api/fixtures/adventure-packs.json'
import { resetPersistedStateForTests } from '../../lib/persistedState'
import { itemDetailQueryOptions } from './queries/useItems'
import { createAppRouter } from '../../router'
import { itemListLink } from './itemListAddress'
import { resourceListVisitStore, setResourceListState } from './resourceListState'
import { EMPTY_ITEM_FILTERS } from './queries/itemList'
import ring from './queries/fixtures/item-adversion.json'
import rings from './queries/fixtures/items-match-adversion-set-tier.json'
import runearm from './queries/fixtures/item-blight-inferno.json'
import set from './queries/fixtures/set-adherent-of-the-mists-set-heroic.json'
import effects from './queries/fixtures/effects-page.json'
import choices from './queries/fixtures/augments-picker-blue.json'

const missingItem = 'src/lib/api/fixtures/missing-item.json'
const missingPath = capturedRequest(missingItem).path
const items = '/resources/items'
const itemPath = items + '/' + ring.slug
const linked = itemListLink({ isRaidOnly: true, searchQuery: 'linked' })
vi.mock('../../app/AppNavBar', () => ({
  default: () => <Link {...linked}>Linked list</Link>,
}))

const initialWidth = window.innerWidth
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.innerWidth = initialWidth
})

async function openList(
  path: string | RegisteredRouter['history'],
  width = 1440,
): Promise<{
  client: QueryClient
  router: RegisteredRouter
  history: RegisteredRouter['history']
  requests: URLSearchParams[]
  follow: () => void
}> {
  window.innerWidth = width
  const requests: URLSearchParams[] = []
  const captures: Record<string, unknown> = {
    ['/v1/items/' + ring.slug]: ring,
    ['/v1/items/' + runearm.slug]: runearm,
    ['/v1/sets/' + set.slug]: set,
    '/v1/augments': choices,
    '/v1/effects': effects,
    '/v1/items': rings,
  }
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input))
    if (url.pathname === missingPath) return capturedRejection(missingItem)
    if (url.pathname === '/v1/items') requests.push(url.searchParams)
    return Response.json(captures[url.pathname])
  })
  const history = typeof path === 'string' ? createMemoryHistory({ initialEntries: [path] }) : path
  const router = createAppRouter(history)
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  await router.load()
  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  )
  await screen.findByRole('tab', { name: 'Items' })
  if (width === 1440) await screen.findByRole('searchbox', { name: 'Search items' })
  const follow = (): boolean => fireEvent.click(screen.getByText('Linked list'))
  return { client, history, router, requests, follow }
}

const search = (): HTMLElement => screen.getByRole('searchbox', { name: 'Search items' })
const rare = (): HTMLElement => screen.getByRole('button', { name: 'Rare only' })
const heading = (name: string): Promise<HTMLElement> => screen.findByRole('heading', { name })
const ledger = (): HTMLElement =>
  document.querySelector<HTMLElement>('.resources-picker .ledger-body')!

const store = resourceListVisitStore('items')

function scrollList(scrollTop: number): void {
  fireEvent.scroll(ledger(), { target: { scrollTop } })
  expect(store.snapshot().scrollTop).toBe(scrollTop)
}

async function expectReturnToTop(
  navigate: () => void | Promise<void>,
  history: RegisteredRouter['history'],
  requests: URLSearchParams[],
): Promise<void> {
  const input = search()
  const body = ledger()
  const length = history.length
  const visit = history.location.state.listVisitId
  const count = requests.length
  await act(async () => {
    await navigate()
  })
  expect(history.length).toBe(length)
  expect(history.location.state.listVisitId).toBe(visit)
  expect(search()).toBe(input)
  expect(ledger()).toBe(body)
  expect(body.scrollTop).toBe(0)
  expect(store.snapshot().scrollTop).toBe(0)
  expect(requests).toHaveLength(count)
}

it('requests only the cold link in StrictMode, resetting omitted filters and checkboxes', async () => {
  setResourceListState('items', {
    searchQuery: 'saved',
    filters: { ...EMPTY_ITEM_FILTERS, isRareOnly: true },
    includesCraftingOptions: false,
    includesSetBonuses: true,
  })
  const { requests, history } = await openList(items + '?raid=true&q=linked')
  expect(search()).toHaveValue('linked')
  expect(rare()).toHaveAttribute('aria-pressed', 'false')
  expect(requests.length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('button', { name: 'Bonuses' }))
  expect(screen.getByRole('checkbox', { name: 'Include crafting options' })).toBeChecked()
  const include = screen.getByRole('checkbox', { name: 'Include set bonuses' })
  expect(include).not.toBeChecked()
  fireEvent.click(include)
  expect(history.location.href).toBe(items + '?include_set_bonuses=true&raid=true&q=linked')
  expect(history.length).toBe(1)
  for (const request of requests) {
    expect(request.get('q')).toBe('linked')
    expect(request.get('raid')).toBe('true')
    expect(request.has('rare')).toBe(false)
  }
})

it.each(['', '?rare=true&q=old'])(
  'restores list and scroll on Back from a mounted link after %s',
  async (suffix) => {
    const { history, requests, follow } = await openList(items + suffix)
    await screen.findByRole('row', { name: new RegExp(ring.name) })
    fireEvent.scroll(ledger(), { target: { scrollTop: 149 } })
    requests.length = 0
    follow()
    await waitFor(() => expect(search()).toHaveValue('linked'))
    await waitFor(() => expect(ledger().scrollTop).toBe(0))
    expect(
      requests.map((request) => [request.get('q'), request.get('raid'), request.get('rare')]),
    ).toEqual([['linked', 'true', null]])
    expect(history.length).toBe(2)
    scrollList(91)
    await expectReturnToTop(follow, history, requests)
    act(() => history.back())
    await waitFor(() => expect(search()).toHaveValue(suffix ? 'old' : ''))
    expect(history.location.href).toBe(items + suffix)
    await waitFor(() => expect(ledger().scrollTop).toBe(149))
  },
)

it('writes filters immediately, preserves the hash and clears modes and checkboxes together', async () => {
  const { history } = await openList(items + '?bonus_match=all&include_set_bonuses=true#results')
  fireEvent.click(rare())
  expect(history.location.href).toBe(
    items + '?bonus_match=all&include_set_bonuses=true&rare=true#results',
  )
  const replace = vi.spyOn(history, 'replace')
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(history.location.href).toBe(items + '#results')
  expect(replace).toHaveBeenCalledTimes(1)
  expect(history.length).toBe(1)
})

it.each([items, '/resources', itemPath, items + '?utm=1&min_level=bad'])(
  'fills %s and keeps the same picker on repeated plain navigation',
  async (path) => {
    setResourceListState('items', {
      searchQuery: 'saved',
      filters: { ...EMPTY_ITEM_FILTERS, isRareOnly: true },
    })
    const { router, history } = await openList(path)
    const input = search()
    const to = path.split('?')[0]
    for (let index = 0; index < 3; index++) {
      await act(() => router.navigate({ to }))
      expect(history.location.href).toBe(to + '?rare=true&q=saved')
      expect(search()).toBe(input)
      expect(input).toHaveValue('saved')
      expect(history.length).toBe(1)
    }
  },
)

it('keeps the unfiltered picker for three plain navigations', async () => {
  const { router, history } = await openList('/resources')
  const input = search()
  for (let index = 0; index < 3; index++) await act(() => router.navigate({ to: '/resources' }))
  expect(history.length).toBe(1)
  expect(search()).toBe(input)
  expect(history.location.href).toBe('/resources')
})

it.each(['', '?rare=true&q=ring'])(
  'returns to the top on Resources from either list route with %s',
  async (suffix) => {
    const { router, history, requests } = await openList(items + suffix)
    await screen.findByRole('row', { name: new RegExp(ring.name) })
    const resources = (): Promise<void> => router.navigate({ to: '/resources' })
    scrollList(145)
    await expectReturnToTop(resources, history, requests)
    scrollList(180)
    await expectReturnToTop(resources, history, requests)
    await expectReturnToTop(resources, history, requests)
    expect(history.location.search).toBe(suffix)
    scrollList(77)
    await expectReturnToTop(() => router.navigate({ href: items + suffix }), history, requests)
  },
)

it.each(['?rare=false', '?q=new&rare=true'])(
  'adds only one step for two links to %s',
  async (suffix) => {
    const { router, history, requests } = await openList(items + '?q=before')
    const navigate = (): Promise<void> => router.navigate({ href: items + suffix })
    await act(navigate)
    expect(history.length).toBe(2)
    expect(await screen.findByRole('searchbox', { name: 'Search items' })).toHaveValue(
      suffix.includes('new') ? 'new' : '',
    )
    scrollList(145)
    await expectReturnToTop(navigate, history, requests)
    act(() => history.back())
    await waitFor(() => expect(search()).toHaveValue('before'))
  },
)

it('corrects saved filters before the first request and preserves typed search on reload', async () => {
  const [first, second] = packs.adventure_packs.map((pack) => pack.name)
  const searchQuery = '  ring  '
  setResourceListState('items', {
    filters: {
      ...EMPTY_ITEM_FILTERS,
      ml: { min: '99', max: '7' },
      pack: [second, first, second, ' '],
    },
    searchQuery,
  })
  resetPersistedStateForTests()
  const { history, requests } = await openList(items)
  expect(requests.length).toBeGreaterThan(0)
  for (const params of [new URLSearchParams(history.location.search), ...requests]) {
    expect.soft(params.get('min_level')).toBe('7')
    expect.soft(params.get('max_level')).toBe('36')
    expect.soft(params.getAll('pack')).toEqual([second, first])
    expect(params.get('q')).toBe('ring')
  }
  expect(search()).toHaveValue(searchQuery)
  expect.soft(screen.getByRole('button', { name: /^Minimum level/ })).toHaveTextContent('7–36')
  expect
    .soft(screen.getByRole('button', { name: 'Pack' }))
    .toHaveAttribute('data-tip', `Pack: ${second}, ${first}`)
  cleanup()
  resetPersistedStateForTests()
  await openList(history)
  expect(search()).toHaveValue(searchQuery)
})

it('keeps the stored place on reload when the same options are saved in another order', async () => {
  const { history } = await openList(items + '?pack=A&pack=B')
  scrollList(160)
  cleanup()
  setResourceListState('items', { filters: { ...EMPTY_ITEM_FILTERS, pack: ['B', 'A'] } })
  await openList(history)
  expect(ledger().scrollTop).toBe(160)
  expect(history.location.search).toBe('?pack=B&pack=A')
})

it('compares the values of a filter without their order and adds a step for a different hash', async () => {
  const { router, history, requests } = await openList(items + '?pack=A&pack=B#results')
  const target = itemListLink({ pack: ['B', 'A'] })
  scrollList(145)
  await expectReturnToTop(() => router.navigate({ ...target, hash: 'results' }), history, requests)
  expect(history.location.search).toBe('?pack=A&pack=B')
  await act(() => router.navigate({ ...target, hash: 'other' }))
  expect(history.length).toBe(2)
  expect(history.location.hash).toBe('#other')
})

it.each([true, false])(
  'compares a link with typing waiting for its write, plain navigation %s',
  async (isPlain) => {
    const { router, history, requests } = await openList(items)
    const input = search()
    vi.useFakeTimers({ toFake: ['performance'] })
    fireEvent.change(input, { target: { value: 'ring' } })
    expect(history.location.search).toBe('?q=ring')
    fireEvent.change(input, { target: { value: 'rings' } })
    expect(input).toHaveValue('rings')
    expect(history.location.search).toBe('?q=ring')
    scrollList(133)
    if (isPlain) {
      await expectReturnToTop(() => router.navigate({ to: '/resources' }), history, requests)
      expect(input).toHaveValue('rings')
      expect(history.location.search).toBe('?q=rings')
    } else {
      await act(() => router.navigate(itemListLink({ searchQuery: 'ring' })))
      expect(history.length).toBe(2)
      vi.useRealTimers()
      expect(await screen.findByRole('searchbox', { name: 'Search items' })).toHaveValue('ring')
      act(() => history.back())
      await waitFor(() => expect(search()).toHaveValue('rings'))
      await waitFor(() => expect(ledger().scrollTop).toBe(133))
    }
  },
)

it.each([
  { searchQuery: 'new', isReducer: false },
  { searchQuery: 'new', isReducer: true },
  { searchQuery: 'old', isReducer: false },
  { searchQuery: 'old', isReducer: true },
])(
  'lands on $searchQuery beside the item with copied state (reducer $isReducer)',
  async ({ searchQuery, isReducer }) => {
    const { router, history } = await openList(itemPath + '?q=old')
    const title = await heading(ring.name)
    const visit = history.location.state.listVisitId
    expect(visit).toBeDefined()
    scrollList(125)
    await act(() =>
      router.navigate({
        ...itemListLink({ searchQuery }),
        state: isReducer
          ? (previous: HistoryState) => ({ ...previous, source: 'from card' })
          : true,
      }),
    )
    expect(history.location.href).toBe(itemPath + '?q=' + searchQuery)
    await waitFor(() => expect(search()).toHaveValue(searchQuery))
    expect(await heading(ring.name)).toBe(title)
    expect(ledger().scrollTop).toBe(0)
    if (isReducer) expect(history.location.state).toMatchObject({ source: 'from card' })
    const destination = history.location.state.listVisitId
    if (searchQuery === 'old') {
      expect(history.length).toBe(1)
      expect(destination).toBe(visit)
      return
    }
    expect(history.length).toBe(2)
    expect(destination).toBeDefined()
    expect(destination).not.toBe(visit)
    act(() => history.back())
    await waitFor(() => expect(search()).toHaveValue('old'))
    expect(history.location.state.listVisitId).toBe(visit)
    await waitFor(() => expect(ledger().scrollTop).toBe(125))
    act(() => history.forward())
    await waitFor(() => expect(search()).toHaveValue('new'))
    expect(history.location.state.listVisitId).toBe(destination)
    expect(await heading(ring.name)).toBe(title)
  },
)

it('keeps a same-list link in the item visit so Back retains later edits', async () => {
  const { router, history, requests } = await openList(items + '?q=ring')
  const row = await screen.findByRole('row', { name: new RegExp(ring.name) })
  fireEvent.click(row)
  await heading(ring.name)
  expect(history.location.state.itemSearchOrigin).toBe(ring.slug)
  scrollList(115)
  fireEvent.click(row)
  await waitFor(() => expect(history.location.href).toBe(itemPath + '?q=ring'))
  expect(ledger().scrollTop).toBe(115)
  await act(() => router.navigate({ to: itemPath }))
  expect(ledger().scrollTop).toBe(115)
  expect(history.length).toBe(2)
  await expectReturnToTop(
    () => router.navigate(itemListLink({ searchQuery: 'ring' })),
    history,
    requests,
  )
  expect(history.location.state.itemSearchOrigin).toBe(ring.slug)
  fireEvent.click(rare())
  act(() => history.back())
  await waitFor(() => expect(history.location.href).toBe(items + '?rare=true&q=ring'))
  expect(rare()).toHaveAttribute('aria-pressed', 'true')
})

it('restores the scroll when coming back through Resources from Settings', async () => {
  const { router, history } = await openList(items)
  scrollList(123)
  await act(() => router.navigate({ to: '/settings' }))
  expect(history.location.pathname).toBe('/settings')
  await act(() => router.navigate({ to: '/resources' }))
  await waitFor(() => expect(ledger().scrollTop).toBe(123))
  expect(history.length).toBe(3)
})

it('adds a step for a same-list link that closes an item in one column', async () => {
  const { history, follow } = await openList(itemPath + '?raid=true&q=linked', 375)
  await heading(ring.name)
  follow()
  await waitFor(() => expect(search()).toHaveValue('linked'))
  expect(history.location.pathname).toBe(items)
  expect(history.length).toBe(2)
  expect(ledger().scrollTop).toBe(0)
  act(() => history.back())
  await heading(ring.name)
})

it('restores the last list of a visit on a two-entry jump', async () => {
  const { router, history, follow } = await openList(items)
  await act(() => router.navigate({ to: itemPath }))
  await heading(ring.name)
  fireEvent.click(rare())
  follow()
  await waitFor(() => expect(search()).toHaveValue('linked'))
  act(() => history.go(-2))
  await waitFor(() => expect(history.location.href).toBe(items + '?rare=true'))
  expect(rare()).toHaveAttribute('aria-pressed', 'true')
})

it('keeps the same pane, trail, slot choice and scroll through a link and Back after cache expiry', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] })
  const { client, history, requests, follow } = await openList(itemPath + '?rare=true&q=old')
  await heading(ring.name)
  const pane = screen.getByRole('region', { name: 'Item details' })
  const band = await waitFor(() => {
    const row = pane.querySelector('.resources-effect-ledger .ledger-row--heading')
    expect(row).not.toBeNull()
    return row!
  })
  fireEvent.mouseEnter(band)
  const card = await screen.findByRole('dialog')
  fireEvent.click(await within(card).findByRole('button', { name: new RegExp(runearm.name) }))
  const title = await heading(runearm.name)
  const socket = pane.querySelector('[data-row-key="socket-0"]')!
  fireEvent.keyDown(socket, { key: 'Enter' })
  const choice = choices.augments[0].name
  const option = await screen.findByText(choice)
  fireEvent.click(option.closest('.resources-socket-choice')!)
  await waitFor(() => expect(document.querySelector('.resources-socket-picker')).toBeNull())
  expect(socket).toHaveTextContent(choice)
  const body = pane.querySelector<HTMLElement>('.resources-detail-pane-body')!
  body.scrollTop = 280
  fireEvent.scroll(ledger(), { target: { scrollTop: 140 } })
  const firstItem = itemDetailQueryOptions(slugFromPathSegment(ring.slug)!).queryKey
  expect(client.getQueryData(firstItem)).toBeDefined()
  await act(() => vi.advanceTimersByTimeAsync(31 * 60 * 1000))
  expect(client.getQueryData(firstItem)).toBeUndefined()
  requests.length = 0
  expect(screen.getByText('Linked list')).toHaveAttribute('href', items + '?raid=true&q=linked')
  function expectSameItem(): void {
    expect(screen.getByRole('region', { name: 'Item details' })).toBe(pane)
    expect(screen.getByRole('heading', { name: runearm.name })).toBe(title)
    expect(screen.getByRole('navigation', { name: 'Detail breadcrumb' })).toHaveTextContent(
      ring.name,
    )
    expect(socket).toBeInTheDocument()
    expect(socket).toHaveTextContent(choice)
    expect(body.scrollTop).toBe(280)
  }
  follow()
  await waitFor(() => expect(search()).toHaveValue('linked'))
  expect(history.location.href).toBe(itemPath + '?raid=true&q=linked')
  expectSameItem()
  expect(ledger().scrollTop).toBe(0)
  expect(requests.map((request) => [request.get('q'), request.get('rare')])).toEqual([
    ['linked', null],
  ])
  scrollList(93)
  await expectReturnToTop(follow, history, requests)
  expect(history.location.href).toBe(itemPath + '?raid=true&q=linked')
  expectSameItem()
  expect(history.length).toBe(2)
  act(() => history.back())
  await waitFor(() => expect(search()).toHaveValue('old'))
  expectSameItem()
  await waitFor(() => expect(ledger().scrollTop).toBe(140))
})

it('keeps edits through item selection, replacement and close and reopens the previous item on Back after a link', async () => {
  const { history, router, follow } = await openList(items)
  fireEvent.click(await screen.findByRole('row', { name: new RegExp(ring.name) }))
  await heading(ring.name)
  fireEvent.click(rare())
  await act(() => router.navigate({ to: items + '/' + runearm.slug, replace: true }))
  await heading(runearm.name)
  expect(history.location.href).toBe(items + '/' + runearm.slug + '?rare=true')
  expect(history.length).toBe(2)
  follow()
  await waitFor(() => expect(search()).toHaveValue('linked'))
  fireEvent.click(screen.getByRole('button', { name: 'Back to items' }))
  await waitFor(() => expect(history.location.href).toBe(items + '?raid=true&q=linked'))
  act(() => history.back())
  await heading(runearm.name)
  expect(history.location.href).toBe(items + '/' + runearm.slug + '?rare=true')
  await act(() => router.navigate({ to: '/resources' }))
  expect(history.location.href).toBe('/resources?rare=true')
  expect(screen.queryByRole('heading', { name: runearm.name })).toBeNull()
})

it('shows the linked list in one column and returns to the item on Back', async () => {
  const { history, follow } = await openList(itemPath, 375)
  await heading(ring.name)
  follow()
  await waitFor(() => expect(search()).toHaveValue('linked'))
  expect(history.location.pathname).toBe(items)
  expect(ledger().scrollTop).toBe(0)
  expect(document.querySelector('.resources-picker')).toHaveFocus()
  act(() => history.back())
  await heading(ring.name)
  expect(screen.queryByRole('searchbox', { name: 'Search items' })).toBeNull()
})

it.each(['bad_slug', missingPath.split('/').at(-1)!])(
  'never retains the missing item %s beside a linked list',
  async (segment) => {
    const { history, follow } = await openList(items + '/' + segment)
    await screen.findByText(/was not found/)
    follow()
    await waitFor(() => expect(search()).toHaveValue('linked'))
    expect(history.location.pathname).toBe(items)
  },
)

it('closes to the linked list after narrowing a visit opened beside an item', async () => {
  const narrow = observeResourceWidth()
  const { history, follow } = await openList(items)
  fireEvent.click(await screen.findByRole('row', { name: new RegExp(ring.name) }))
  await heading(ring.name)
  follow()
  await waitFor(() => expect(search()).toHaveValue('linked'))
  narrow()
  expect(screen.queryByRole('searchbox', { name: 'Search items' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Back to items' }))
  await waitFor(() => expect(search()).toHaveValue('linked'))
  expect(history.location.href).toBe(items + '?raid=true&q=linked')
})

function observeResourceWidth() {
  let resize: ResizeObserverCallback | undefined
  vi.stubGlobal(
    'ResizeObserver',
    class extends ResizeObserver {
      constructor(privateCallback: ResizeObserverCallback) {
        super(privateCallback)
        this.observe = (element) => {
          if (element.classList.contains('resources-body')) resize = privateCallback
        }
      }
    },
  )
  return () => {
    window.innerWidth = 375
    act(() =>
      resize?.([{ contentRect: { width: 375 } } as ResizeObserverEntry], {} as ResizeObserver),
    )
  }
}

it('keeps changes when a narrow close goes back to the stale list entry', async () => {
  const narrow = observeResourceWidth()
  const { history } = await openList(items)
  const back = vi.spyOn(window.history, 'back').mockImplementation(() => history.back())
  fireEvent.click(await screen.findByRole('row', { name: new RegExp(ring.name) }))
  await heading(ring.name)
  fireEvent.click(rare())
  expect(history.location.href).toBe(itemPath + '?rare=true')
  narrow()
  fireEvent.click(screen.getByRole('button', { name: 'Back to items' }))
  await waitFor(() => expect(rare()).toHaveAttribute('aria-pressed', 'true'))
  expect(history.location.href).toBe(items + '?rare=true')
  expect(back).toHaveBeenCalledOnce()
})

it('reads an explicit default as an empty list and remembers it across plain navigation', async () => {
  setResourceListState('items', {
    searchQuery: 'saved',
    filters: { ...EMPTY_ITEM_FILTERS, isRareOnly: true },
  })
  const { router, history } = await openList(items + '?rare=false')
  expect(rare()).toHaveAttribute('aria-pressed', 'false')
  expect(search()).toHaveValue('')
  expect(history.location.href).toBe(items)
  await act(() => router.navigate({ to: '/settings' }))
  await act(() => router.navigate({ to: '/resources' }))
  expect(await screen.findByRole('searchbox', { name: 'Search items' })).toHaveValue('')
  expect(history.location.href).toBe('/resources')
})
