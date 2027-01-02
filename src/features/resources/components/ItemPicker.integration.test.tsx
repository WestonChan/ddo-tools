import { useResourceListState } from '../resourceListState'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { slugFromPathSegment, type Slug, type ApiQuestDetail } from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import { capturedParameter, capturedRejection } from '../../../test/capturedAnswer'
import { resetPersistedStateForTests } from '../../../lib/persistedState'
import capturedNullIconSetPageResponse from '../queries/fixtures/sets-null-icon-page.json'
import { useItemSearchQuery } from '../queries/useItems'
import { ItemPicker } from './ItemPicker'
import { HoverCardProvider } from '../../../components'
import effectPageResponse from '../queries/fixtures/effects-page.json'
import capturedSetPageResponse from '../queries/fixtures/sets-page.json'
import type { ApiEffectVocabularyRow, ApiItemRow } from '../../../lib/api'
import slotsResponse from '../queries/fixtures/equipment-slots.json'
import abilitiesResponse from '../queries/fixtures/weapon-abilities.json'
import materialsResponse from '../queries/fixtures/item-materials.json'
import socketsResponse from '../queries/fixtures/augment-slot-types-filter-families.json'
import slaveLords from '../queries/fixtures/crafting-system-slave-lords-crafting.json'
import craftingResponse from '../queries/fixtures/crafting-systems.json'
import packsResponse from '../../../lib/api/fixtures/adventure-packs.json'
import raidsResponse from '../queries/fixtures/quests-page-raids.json'
import { cardNameIn } from '../../../test/cardNameIn'
import { matchingFacts, namedByFacts } from '../../../test/matchingFacts'

import * as cards from './detail/ResourceHoverCards'
import page from '../queries/fixtures/data-build-search-ring.json'
import rings from '../queries/fixtures/data-build-search-ring-full.json'
import spellsight from '../queries/fixtures/effects-page-spellsight.json'
import strength from '../queries/fixtures/effect-strength.json'
import { toItemSummary } from '../queries/items'
import {
  itemMatchParameters,
  ITEM_LIST_FILTERS,
  declaredItemFilters,
  DEFAULT_ITEM_MATCH_SOURCES,
  EMPTY_ITEM_FILTERS,
} from '../queries/itemList'

const capturedNullIconSetPage = apiFixture(capturedNullIconSetPageResponse)
const effectPage = apiFixture(effectPageResponse)
const capturedSetPage = apiFixture(capturedSetPageResponse)

const REJECTED_SORT = 'src/lib/api/fixtures/rejected-sort.json'
const REJECTED_VOCABULARY = 'src/lib/api/fixtures/rejected-vocabulary-parameter.json'
const REJECTED_BONUS = 'src/lib/api/fixtures/rejected-bonus-value.json'
const REJECTED_SET = 'src/lib/api/fixtures/rejected-retired-set.json'
const REJECTED_PACK = 'src/lib/api/fixtures/rejected-retired-pack.json'
const SECOND_REJECTED_PACK = 'src/lib/api/fixtures/rejected-second-retired-pack.json'
const retiredBonus = capturedParameter(REJECTED_BONUS, 'bonus')
const retiredSet = capturedParameter(REJECTED_SET, 'set')
const setPageBeforeRetirement = {
  ...capturedSetPage,
  sets: [{ ...capturedSetPage.sets[0], name: retiredSet }, ...capturedSetPage.sets.slice(1)],
  total: capturedSetPage.sets.length,
}
const [keptPack, firstRetiredPack, secondRetiredPack, ...otherPacks] = packsResponse.adventure_packs
const packsBeforeRetirement = {
  ...packsResponse,
  adventure_packs: [
    keptPack,
    { ...firstRetiredPack, name: capturedParameter(REJECTED_PACK, 'pack') },
    { ...secondRetiredPack, name: capturedParameter(SECOND_REJECTED_PACK, 'pack') },
    ...otherPacks,
  ],
}

function vocabularyRow(name: string, kind: 'effect' | 'stat', slug: Slug): ApiEffectVocabularyRow {
  return {
    ...effectPage.effects[0],
    slug,

    name,
    kind,
  }
}

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function resourceResultCount(): HTMLElement {
  return document.querySelector<HTMLElement>('.resources-result-count')!
}

describe('ItemPicker name cards', () => {
  afterEach(() => {
    vi.useRealTimers()
    resetPersistedStateForTests()
  })

  function picker(): { open: ReturnType<typeof vi.fn>; requests: string[] } {
    resetPersistedStateForTests()
    const open = vi.fn()
    const requests: string[] = []
    const alias = spellsight.effects[2]
    const vocabulary = spellsight.effects
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(String(input))
      if (url.searchParams.get('view') === 'full') {
        requests.push(url.pathname + url.search)
        return Response.json({
          total: url.pathname === '/v1/items' ? rings.items.length : 1,
          limit: 50,
          offset: 0,
          ...(url.pathname === '/v1/items'
            ? { items: rings.items }
            : {
                effects: [
                  {
                    ...strength,
                    name: alias.name,
                    slug: alias.slug,
                    id: alias.id,
                    aliases: alias.aliases,
                  },
                ],
              }),
        })
      }
      return Response.json(
        url.pathname === '/v1/items'
          ? { ...page, total: page.items.length }
          : { effects: vocabulary, total: vocabulary.length, limit: 200, offset: 0 },
      )
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <HoverCardProvider>
          <ItemPicker
            category="items"
            activeSearchQuery="ring"
            selectedItemSlug={null}
            onOpenItem={open}
          />
        </HoverCardProvider>
      </QueryClientProvider>,
    )
    return { open, requests }
  }

  async function hover(anchor: HTMLElement, delayMs: number): Promise<HTMLElement> {
    vi.useFakeTimers()
    if (anchor.matches('[role="option"]'))
      fireEvent.pointerMove(cardNameIn(anchor), { pointerType: 'mouse' })
    else fireEvent.mouseOver(anchor)
    await act(() => vi.advanceTimersByTimeAsync(delayMs - 1))
    expect(screen.queryByRole('dialog')).toBeNull()
    await act(() => vi.advanceTimersByTimeAsync(1))
    return screen.getByRole('dialog')
  }

  it('prefetches adjacent items and passes the list match through to the row card', async () => {
    const content = vi.spyOn(cards, 'useItemCard')
    const { requests, open } = picker()
    const row = (await screen.findByText(page.items[0].name)).closest<HTMLElement>('.ledger-row')!
    expect(row).toHaveAttribute('data-hover-card-kind', 'item')
    expect(row.querySelector('.ledger-cell--primary')).toHaveTextContent(page.items[0].name)
    const card = await hover(row, 260)
    expect(card).toHaveTextContent(page.items[0].name)
    expect(requests).toEqual([
      '/v1/items?' +
        page.items.map((item) => 'slug=' + item.slug).join('&') +
        '&view=full&limit=50',
    ])
    expect(content.mock.lastCall?.[0]).toMatchObject({
      itemMatch: toItemSummary(apiFixture(page.items[0]) as ApiItemRow).matched,
      matchParameters: itemMatchParameters(EMPTY_ITEM_FILTERS, DEFAULT_ITEM_MATCH_SOURCES),
    })
    fireEvent.click(row)
    expect(open).toHaveBeenCalledWith(page.items[0].slug, 'ring')
  })

  it('prefetches neighbouring bonuses and keeps the matched alias and type count on a selectable option', async () => {
    const { requests } = picker()
    fireEvent.click(await screen.findByRole('button', { name: 'Bonuses' }))
    const alias = spellsight.effects[2]
    const parent = await screen.findByRole('option', {
      name: (name) => name.startsWith(alias.name),
    })
    fireEvent.click(parent.querySelector('.combobox-option-caption')!)
    const option = screen.getByRole('option', { name: /Spellcraft .*Exceptional/ })
    expect(option).toHaveClass('combobox-option--nested')
    const card = await hover(option, 120)
    expect(requests).toEqual([
      '/v1/effects?items_limit=0&augments_limit=0&set_tiers_limit=0&slug=' +
        alias.slug +
        '&slug=' +
        spellsight.effects[0].slug +
        '&slug=' +
        spellsight.effects[1].slug +
        '&view=full&limit=50',
    ])
    expect(card).toHaveTextContent(alias.matched_alias!)
    expect(card).toHaveTextContent(/Items with Exceptional\s*12/)
    fireEvent.click(option)
    expect(option).toHaveAttribute('aria-selected', 'true')
  })
})

it('opens the crafting system once and still selects its filter option', async () => {
  resetPersistedStateForTests()
  const detailPath = '/v1/crafting-systems/' + slaveLords.slug
  const details: string[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input))
    if (url.pathname.startsWith('/v1/crafting-systems/')) details.push(url.pathname + url.search)
    if (url.pathname === detailPath) return Response.json(slaveLords)
    if (url.pathname === '/v1/crafting-systems') return Response.json(craftingResponse)
    return Response.json({ items: [], total: 0, limit: 200, offset: 0 })
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user = userEvent.setup()
  const view = render(
    <QueryClientProvider client={client}>
      <HoverCardProvider>
        <ItemPickerHarness />
      </HoverCardProvider>
    </QueryClientProvider>,
  )
  await user.click(await screen.findByRole('button', { name: 'Crafting system' }))
  const option = await screen.findByRole('option', { name: new RegExp(slaveLords.name) })
  expect(details).toEqual([])
  await user.hover(cardNameIn(option))
  const card = await screen.findByRole('dialog')
  expect(card).toHaveAttribute('data-kind', 'craftingSystem')
  expect(within(card).getByRole('heading', { name: slaveLords.name })).toBeVisible()
  expect(details).toEqual([detailPath])
  await user.click(option)
  expect(option).toHaveAttribute('aria-selected', 'true')
  view.unmount()
  client.clear()
  resetPersistedStateForTests()
})

describe('ItemPicker Raid hover cards', () => {
  const capturedRaid = apiFixture(raidsResponse).quests.find((quest) => quest.is_raid)!

  it.each([capturedRaid.pack, null])(
    'opens the quest card with pack %s and caches only the hovered raid',
    async (pack) => {
      const raid = { ...capturedRaid, pack }
      const questDetail: ApiQuestDetail = { ...raid, items: [], augments: [] }
      const detailPath = `/v1/quests/${raid.slug}`
      const detailRequests: string[] = []
      vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
        const path = new URL(String(request)).pathname
        if (path.startsWith('/v1/quests/')) detailRequests.push(path)
        const responses: Record<string, unknown> = {
          '/v1/items': { total: 0, limit: 200, offset: 0, items: [] },
          '/v1/quests': {
            ...raidsResponse,
            offset: 0,
            total: 2,
            quests: [
              raid,
              { ...capturedRaid, slug: 'neighbouring-raid', name: 'Neighbouring raid' },
            ],
          },
          [detailPath]: questDetail,
        }
        expect(responses[path], path).toBeDefined()
        return Promise.resolve(new Response(JSON.stringify(responses[path])))
      })
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      const user = userEvent.setup()
      const view = render(
        <QueryClientProvider client={client}>
          <HoverCardProvider>
            <ItemPickerHarness />
          </HoverCardProvider>
        </QueryClientProvider>,
      )
      await user.click(await screen.findByRole('button', { name: 'Raid' }))
      const option = await screen.findByRole('option', { name: new RegExp(raid.name) })
      expect(screen.getAllByRole('option')).toHaveLength(2)
      expect(detailRequests).toEqual([])
      for (let hover = 0; hover < 2; hover++) {
        await user.hover(cardNameIn(option))
        const card = await screen.findByRole('dialog')
        expect(within(card).getByRole('heading', { name: raid.name })).toBeVisible()
        if (pack !== null) expect(within(card).getByText(pack.name, { exact: true })).toBeVisible()
        expect(detailRequests).toEqual([detailPath])
        await user.unhover(cardNameIn(option))
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      }
      view.unmount()
      client.clear()
    },
  )

  it('shows the quest error notice when the hovered raid request fails', async () => {
    const detailPath = `/v1/quests/${capturedRaid.slug}`
    const detailRequests: string[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const path = new URL(String(request)).pathname
      if (path.startsWith('/v1/quests/')) {
        detailRequests.push(path)
        return Promise.resolve(new Response('Quest unavailable', { status: 500 }))
      }
      expect(['/v1/items', '/v1/quests']).toContain(path)
      return Promise.resolve(
        new Response(
          JSON.stringify(
            path === '/v1/quests' ? raidsResponse : { total: 0, limit: 200, offset: 0, items: [] },
          ),
        ),
      )
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const user = userEvent.setup()
    const view = render(
      <QueryClientProvider client={client}>
        <HoverCardProvider>
          <ItemPickerHarness />
        </HoverCardProvider>
      </QueryClientProvider>,
    )
    await user.click(await screen.findByRole('button', { name: 'Raid' }))
    await user.hover(
      cardNameIn(await screen.findByRole('option', { name: new RegExp(capturedRaid.name) })),
    )
    const card = await screen.findByRole('dialog')
    expect(within(card).getByRole('button', { name: 'Retry' })).toBeVisible()
    expect(within(card).getByText('The game-data service had a problem.')).toBeVisible()
    expect(detailRequests).toEqual([detailPath])
    view.unmount()
    client.clear()
  })
})

describe('ItemPicker page errors', () => {
  it('shows a failed filter vocabulary inside its picker instead of No matches', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const path = new URL(String(request)).pathname
      return Promise.resolve(
        path === '/v1/equipment-slots'
          ? capturedRejection(REJECTED_VOCABULARY)
          : new Response(JSON.stringify({ total: 0, limit: 200, offset: 0, items: [] })),
      )
    })
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ItemPickerHarness />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(resourceResultCount()).toHaveTextContent('0 results'))
    await userEvent.click(screen.getByRole('button', { name: 'Gear slot' }))
    expect(await screen.findByText('Could not load Gear slot options.')).toBeInTheDocument()
    expect(screen.queryByText('No matches.')).toBeNull()
    expect(document.querySelectorAll('.status-notice')).toHaveLength(1)
    expect(screen.getByRole('group', { name: 'Gear slot picker' })).toContainElement(
      screen.getByText('Could not load Gear slot options.'),
    )
    const report = screen.getByRole('link', { name: 'Report a bug' })
    expect(new URL(report.getAttribute('href') ?? '').searchParams.get('title')).toContain(
      '/v1/equipment-slots',
    )
  })

  it('names the failed Pack vocabulary in its open picker', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const path = new URL(String(request)).pathname
      return Promise.resolve(
        path === '/v1/adventure-packs' || path === '/v1/equipment-slots'
          ? capturedRejection(REJECTED_VOCABULARY)
          : new Response(JSON.stringify({ total: 0, limit: 200, offset: 0, items: [] })),
      )
    })
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ItemPickerHarness />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(resourceResultCount()).toHaveTextContent('0 results'))
    await userEvent.click(screen.getByRole('button', { name: 'Gear slot' }))
    expect(await screen.findByText('Could not load Gear slot options.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Pack' }))
    expect(await screen.findByText('Could not load Pack options.')).toBeInTheDocument()
    expect(screen.queryByText('Could not load Gear slot options.')).toBeNull()
    expect(screen.queryByText('No matches.')).toBeNull()
    expect(document.querySelectorAll('.status-notice')).toHaveLength(1)
  })
  it('requests only items on mount and loads each vocabulary when its picker opens', async () => {
    let finishSlots: ((response: Response) => void) | undefined
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const path = new URL(String(request)).pathname
      if (path === '/v1/equipment-slots') {
        return new Promise<Response>((resolve) => {
          finishSlots = resolve
        })
      }
      const responses: Record<string, unknown> = {
        '/v1/items': { total: 0, limit: 200, offset: 0, items: [] },
        '/v1/effects': {
          total: 1,
          limit: 10000,
          offset: 0,
          effects: [vocabularyRow('Strength', 'stat', slugFromPathSegment('test-1')!)],
        },
        '/v1/adventure-packs': {
          total: 1,
          limit: 10000,
          offset: 0,
          adventure_packs: [
            {
              slug: slugFromPathSegment('test-1')!,
              name: 'Vault of Night',
              is_free_to_play: false,
            },
          ],
        },
        '/v1/quests': {
          total: 1,
          limit: 10000,
          offset: 0,
          quests: [
            { slug: slugFromPathSegment('test-7')!, name: 'The Raid', pack: null, is_raid: true },
          ],
        },
      }
      return Promise.resolve(new Response(JSON.stringify(responses[path]), { status: 200 }))
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ItemPickerHarness />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(resourceResultCount()).toHaveTextContent(/^0 results$/))
    expect(fetchMock.mock.calls.map(([request]) => new URL(String(request)).pathname)).toEqual([
      '/v1/items',
    ])
    expect(new URL(String(fetchMock.mock.calls[0][0])).searchParams.getAll('sort')).toEqual([
      '-minimum_level',
      'name',
    ])
    expect(screen.getByRole('columnheader', { name: 'ML' })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Gear slot' }))
    expect(screen.getByText('Loading options…')).toHaveAttribute('role', 'status')
    expect(fetchMock.mock.calls.map(([request]) => new URL(String(request)).pathname)).toEqual([
      '/v1/items',
      '/v1/equipment-slots',
    ])
    finishSlots?.(
      new Response(
        JSON.stringify({
          total: 1,
          limit: 10000,
          offset: 0,
          equipment_slots: [
            {
              slug: slugFromPathSegment('test-1')!,
              name: 'Trinket',
              sort_order: 1,
              category: 'Jewelry',
            },
          ],
        }),
        { status: 200 },
      ),
    )
    expect(await screen.findByRole('option', { name: 'Trinket' })).toBeInTheDocument()
    for (const [picker, endpoint, option] of [
      ['Bonuses', '/v1/effects', 'Strength'],
      ['Pack', '/v1/adventure-packs', 'Vault of Night'],
      ['Raid', '/v1/quests', 'The Raid'],
    ]) {
      await userEvent.click(screen.getByRole('button', { name: picker }))
      expect(await screen.findByRole('option', { name: new RegExp(option) })).toBeInTheDocument()
      expect(new URL(String(fetchMock.mock.lastCall?.[0])).pathname).toBe(endpoint)
    }
  })

  it('keeps the filter controls available after a loaded page is followed by a 400', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const url = new URL(String(request))
      if (url.pathname === '/v1/items') {
        if (url.searchParams.has('bonus')) {
          expect(url.searchParams.getAll('bonus')).toEqual([retiredBonus])
          return Promise.resolve(capturedRejection(REJECTED_BONUS))
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              total: 1,
              limit: 200,
              offset: 0,
              items: [
                {
                  slug: slugFromPathSegment('test-1')!,
                  name: 'Bloodstone',
                  slot: 'Trinket',
                  category: 'Jewelry',
                  item_type: null,
                  minimum_level: 12,
                  enhancement_bonus: null,
                  icon: null,
                  pack: 'Vault of Night',
                  is_raid: false,
                  is_rare: false,
                  is_legacy: false,
                  matched: null,
                },
              ],
            }),
            { status: 200 },
          ),
        )
      }
      const vocabulary: Record<string, unknown> = {
        '/v1/effects': {
          total: 1,
          limit: 10000,
          offset: 0,
          effects: [vocabularyRow(retiredBonus, 'stat', slugFromPathSegment('test-2')!)],
        },
        '/v1/equipment-slots': {
          total: 1,
          limit: 10000,
          offset: 0,
          equipment_slots: [
            {
              slug: slugFromPathSegment('test-1')!,
              name: 'Trinket',
              sort_order: 1,
              category: 'Jewelry',
            },
          ],
        },
        '/v1/adventure-packs': {
          total: 1,
          limit: 10000,
          offset: 0,
          adventure_packs: [
            {
              slug: slugFromPathSegment('test-1')!,
              name: 'Vault of Night',
              is_free_to_play: false,
            },
          ],
        },
        '/v1/quests': { total: 0, limit: 10000, offset: 0, quests: [] },
      }
      return Promise.resolve(
        new Response(JSON.stringify(vocabulary[url.pathname]), { status: 200 }),
      )
    })
    const queryClient = new QueryClient()
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <ItemPickerHarness />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(resourceResultCount()).toHaveTextContent(/^1 result$/))
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    await user.click(screen.getByRole('option', { name: new RegExp(retiredBonus) }))
    expect(
      await screen.findByText(
        `Bonuses: "${retiredBonus} (Any type)" is no longer in the game data.`,
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Report a bug' })).toBeNull()
    expect(screen.getByRole('searchbox', { name: 'Search items' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bonuses' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: namedByFacts('Show applied', '1') }),
    ).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: /Name/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    expect(resourceResultCount()).toBeEmptyDOMElement()
    expect(screen.queryByText('The game data API returned 400')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Remove from Bonuses' }))
    await waitFor(() => expect(resourceResultCount()).toHaveTextContent(/^1 result$/))
    expect(screen.getByRole('row', { name: /Bloodstone/ })).toBeInTheDocument()
    expect(screen.queryByText(/no longer in the game data/)).toBeNull()
    expect(screen.queryByText('Something went wrong on our side.')).toBeNull()
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(
          ([request]) => new URL(String(request)).pathname === '/v1/items',
        ),
      ).toHaveLength(2),
    )
  })

  it('names and clears a rejected Set value while preserving other filters', async () => {
    const itemRequests: URL[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const url = new URL(String(request))
      if (url.pathname === '/v1/sets') {
        return Promise.resolve(new Response(JSON.stringify(setPageBeforeRetirement)))
      }
      if (url.pathname === '/v1/adventure-packs') {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              total: 1,
              limit: 10000,
              offset: 0,
              adventure_packs: [
                {
                  slug: slugFromPathSegment('test-1')!,
                  name: 'Vault of Night',
                  is_free_to_play: false,
                },
              ],
            }),
            { status: 200 },
          ),
        )
      }
      itemRequests.push(url)
      if (url.searchParams.has('set')) {
        expect(url.searchParams.getAll('set')).toEqual([retiredSet])
        return Promise.resolve(capturedRejection(REJECTED_SET))
      }
      return Promise.resolve(
        new Response(JSON.stringify({ total: 1, limit: 200, offset: 0, items: [] }), {
          status: 200,
        }),
      )
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ItemPickerHarness />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(resourceResultCount()).toHaveTextContent(/^1 result$/))
    await userEvent.click(screen.getByRole('button', { name: 'Pack' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Vault of Night' }))
    await userEvent.click(screen.getByRole('button', { name: 'Set' }))
    await userEvent.click(await screen.findByRole('option', { name: retiredSet }))
    expect(
      await screen.findByText(`Set: "${retiredSet}" is no longer in the game data.`),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remove from Set' }))
    await waitFor(() => expect(resourceResultCount()).toHaveTextContent(/^1 result$/))
    expect(screen.queryByText(/no longer in the game data/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: namedByFacts('Show applied', '1') }))
    expect(screen.getByRole('button', { name: 'Remove Pack: Vault of Night' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Remove Set:/ })).not.toBeInTheDocument()
    expect(
      itemRequests.some(
        (url) =>
          !url.searchParams.has('set') &&
          url.searchParams.getAll('pack').join() === 'Vault of Night',
      ),
    ).toBe(true)
  })

  it.each([false, true])(
    'recovers from two saved rejected values with separate filters: %s',
    async (hasSeparateFilters) => {
      const staleSelections = [
        {
          label: 'Pack',
          parameter: 'pack',
          value: capturedParameter(REJECTED_PACK, 'pack'),
          rejection: REJECTED_PACK,
        },
        hasSeparateFilters
          ? { label: 'Set', parameter: 'set', value: retiredSet, rejection: REJECTED_SET }
          : {
              label: 'Pack',
              parameter: 'pack',
              value: capturedParameter(SECOND_REJECTED_PACK, 'pack'),
              rejection: SECOND_REJECTED_PACK,
            },
      ]
      let hasRetiredValues = false
      const itemRequests: URL[] = []
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
        const url = new URL(String(request))
        if (url.pathname === '/v1/adventure-packs')
          return new Response(JSON.stringify(packsBeforeRetirement))
        if (url.pathname === '/v1/sets')
          return new Response(JSON.stringify(setPageBeforeRetirement))
        expect(url.pathname).toBe('/v1/items')
        itemRequests.push(url)
        const rejected =
          hasRetiredValues &&
          staleSelections.find(({ parameter, value }) =>
            url.searchParams.getAll(parameter).includes(value),
          )
        return rejected
          ? capturedRejection(rejected.rejection)
          : new Response(JSON.stringify({ total: 0, limit: 200, offset: 0, items: [] }))
      })
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      const view = render(
        <StrictMode>
          <QueryClientProvider client={client}>
            <ItemPickerHarness />
          </QueryClientProvider>
        </StrictMode>,
      )
      await waitFor(() => expect(resourceResultCount()).toHaveTextContent(/^0 results$/))
      for (const selection of [
        ...staleSelections,
        { label: 'Pack', parameter: 'pack', value: keptPack.name },
      ]) {
        await userEvent.click(screen.getByRole('button', { name: selection.label }))
        await userEvent.click(await screen.findByRole('option', { name: selection.value }))
        await waitFor(() =>
          expect(itemRequests.at(-1)?.searchParams.getAll(selection.parameter)).toContain(
            selection.value,
          ),
        )
        await userEvent.click(screen.getByRole('button', { name: selection.label }))
      }
      await waitFor(() => expect(resourceResultCount()).toHaveTextContent(/^0 results$/))
      view.unmount()
      client.clear()
      resetPersistedStateForTests()
      hasRetiredValues = true
      itemRequests.length = 0
      render(
        <StrictMode>
          <QueryClientProvider
            client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
          >
            <ItemPickerHarness />
          </QueryClientProvider>
        </StrictMode>,
      )
      for (const [index, rejected] of staleSelections.entries()) {
        const heading = `${rejected.label}: "${rejected.value}" is no longer in the game data.`
        expect(await screen.findByText(heading)).toBeInTheDocument()
        expect(screen.getAllByText(/no longer in the game data/)).toHaveLength(1)
        expect(itemRequests).toHaveLength(index + 1)
        await userEvent.click(screen.getByRole('button', { name: `Remove from ${rejected.label}` }))
        await waitFor(() => expect(itemRequests).toHaveLength(index + 2))
        expect(itemRequests.at(-1)?.searchParams.getAll(rejected.parameter)).not.toContain(
          rejected.value,
        )
        expect(itemRequests.at(-1)?.searchParams.getAll('pack')).toContain(keptPack.name)
        expect(itemRequests.at(-1)?.searchParams.get('offset')).toBe('0')
        expect(screen.queryByText(heading)).toBeNull()
      }
      await waitFor(() => expect(resourceResultCount()).toHaveTextContent(/^0 results$/))
      expect(screen.queryByText(/no longer in the game data/)).toBeNull()
      expect(screen.queryByText('Something went wrong on our side.')).toBeNull()
      expect(screen.getByRole('searchbox', { name: 'Search items' })).toHaveFocus()
      expect(itemRequests.at(-1)?.searchParams.getAll('pack')).toEqual([keptPack.name])
      expect(itemRequests.at(-1)?.searchParams.getAll('set')).toEqual([])
    },
  )

  it('keeps the headers and offers Reset sort after a sorted request returns 400', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const parameters = new URL(String(request)).searchParams
      if (parameters.get('sort') === 'minimum_level') {
        return Promise.resolve(capturedRejection(REJECTED_SORT))
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            total: 1,
            limit: 200,
            offset: 0,
            items: [
              {
                slug: slugFromPathSegment('test-1')!,
                name: 'Bloodstone',
                slot: 'Trinket',
                category: 'Jewelry',
                item_type: null,
                minimum_level: 12,
                enhancement_bonus: null,
                icon: null,
                pack: null,
                is_raid: false,
                is_rare: false,
                is_legacy: false,
                matched: null,
              },
            ],
          }),
          { status: 200 },
        ),
      )
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ItemPickerHarness />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(resourceResultCount()).toHaveTextContent(/^1 result$/))
    await userEvent.click(screen.getByRole('columnheader', { name: 'ML' }))
    expect(await screen.findByText('Something went wrong on our side.')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: /ML/ })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Search items' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gear slot' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reset sort' }))
    await waitFor(() => expect(resourceResultCount()).toHaveTextContent(/^1 result$/))
    expect(new URL(String(fetchMock.mock.calls[0][0])).searchParams.getAll('sort')).toEqual([
      '-minimum_level',
      'name',
    ])
    expect(screen.getByRole('columnheader', { name: 'ML' })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
    expect(
      fetchMock.mock.calls.filter(
        ([request]) => new URL(String(request)).searchParams.get('sort') === 'minimum_level',
      ),
    ).toHaveLength(1)
  })

  it('keeps controls available and retries an initial 400', async () => {
    let listRequests = 0
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      listRequests += 1
      return Promise.resolve(
        listRequests === 1
          ? capturedRejection(REJECTED_SORT)
          : new Response(JSON.stringify({ total: 0, limit: 200, offset: 0, items: [] }), {
              status: 200,
            }),
      )
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ItemPickerHarness />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Something went wrong on our side.')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: /Name/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(resourceResultCount()).toHaveTextContent(/^0 results$/))
    expect(listRequests).toBe(2)
  })
})

function ItemPickerHarness(): React.JSX.Element {
  const query = useItemSearchQuery(useResourceListState('items').searchQuery)
  return <ItemPicker category="items" activeSearchQuery={query} selectedItemSlug={null} />
}

it('lists a captured set with a null icon without creating a broken image', async () => {
  const nullIconSet = capturedNullIconSetPage.sets.find((set) => set.icon === null)!
  expect(nullIconSet).toBeDefined()
  vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
    const path = new URL(String(request)).pathname
    const response =
      path === '/v1/sets'
        ? { sets: [nullIconSet], total: 1, limit: 10000, offset: 0 }
        : { items: [], total: 0, limit: 200, offset: 0 }
    return Promise.resolve(new Response(JSON.stringify(response)))
  })
  const { container } = render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ItemPickerHarness />
    </QueryClientProvider>,
  )
  await waitFor(() => expect(resourceResultCount()).toHaveTextContent('0 results'))
  await userEvent.click(screen.getByRole('button', { name: 'Set' }))
  expect(await screen.findByRole('option', { name: nullIconSet.name })).toBeInTheDocument()
  expect(container.querySelector('img')).toBeNull()
})

const declaredVocabularyResponses: Record<
  string,
  { response: unknown; firstLabel: string; restoredLabel?: string }
> = {
  '/v1/equipment-slots': {
    response: slotsResponse,
    firstLabel: slotsResponse.equipment_slots[0].name,
  },
  '/v1/effects': {
    response: effectPageResponse,
    firstLabel: effectPageResponse.effects[0].name,
    restoredLabel: `${effectPageResponse.effects[0].name} (Any type)`,
  },
  '/v1/sets': {
    response: capturedNullIconSetPageResponse,
    firstLabel: capturedNullIconSetPageResponse.sets[0].name,
  },
  '/v1/adventure-packs': {
    response: packsResponse,
    firstLabel: packsResponse.adventure_packs[0].name,
  },
  '/v1/quests': { response: raidsResponse, firstLabel: raidsResponse.quests[0].name },
  '/v1/weapon-abilities': {
    response: abilitiesResponse,
    firstLabel: abilitiesResponse.weapon_abilities[0].name,
  },
  '/v1/item-materials': {
    response: materialsResponse,
    firstLabel: materialsResponse.item_materials[0].name,
  },
  '/v1/augment-slot-types': {
    response: socketsResponse,
    firstLabel: socketsResponse.augment_slot_types[0].name,
  },
  '/v1/crafting-systems': {
    response: craftingResponse,
    firstLabel: craftingResponse.crafting_systems[0].name,
  },
}

describe('declared item filter options', () => {
  it.each(
    declaredItemFilters({ canListWeapons: true }).filter(
      (declaration) => declaration.kind === 'multi',
    ),
  )(
    '$key loads restored labels only when needed and retries background failures on open',
    async (declaration) => {
      const { path } = declaration.optionSource.request
      const capture = declaredVocabularyResponses[path]
      expect(capture, 'Missing captured vocabulary for ' + path).toBeDefined()
      let isReloaded = false
      let release: (response: Response) => void = () => {
        throw new Error('No pending vocabulary request')
      }
      const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
        const requestedPath = new URL(String(request)).pathname
        if (requestedPath === path)
          return isReloaded
            ? new Promise<Response>((resolve) => {
                release = resolve
              })
            : Promise.resolve(new Response(JSON.stringify(capture.response)))
        expect(requestedPath).toBe('/v1/items')
        return Promise.resolve(
          new Response(JSON.stringify({ total: 0, limit: 200, offset: 0, items: [] })),
        )
      })
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      const view = render(
        <QueryClientProvider client={client}>
          <ItemPickerHarness />
        </QueryClientProvider>,
      )
      await userEvent.click(await screen.findByRole('button', { name: declaration.label }))
      await userEvent.click(
        await screen.findByRole('option', { name: (name) => name.startsWith(capture.firstLabel) }),
      )
      const { parameter } = ITEM_LIST_FILTERS[declaration.key]
      await waitFor(() =>
        expect(
          fetchMock.mock.calls.some(([request]) =>
            new URL(String(request)).searchParams.has(parameter),
          ),
        ).toBe(true),
      )
      const selectedRequest = fetchMock.mock.calls
        .map(([request]) => new URL(String(request)))
        .find((url) => url.searchParams.has(parameter))!
      const storedValue = selectedRequest.searchParams.get(parameter)!
      view.unmount()
      client.clear()
      isReloaded = true
      const restoredLabel = capture.restoredLabel ?? capture.firstLabel
      const hasDistinctLabel = storedValue !== restoredLabel
      for (const isFailure of hasDistinctLabel ? [false, true] : [false]) {
        resetPersistedStateForTests()
        fetchMock.mockClear()
        const restoredClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
        const restoredView = render(
          <QueryClientProvider client={restoredClient}>
            <ItemPickerHarness />
          </QueryClientProvider>,
        )
        const appliedToggle = await screen.findByRole('button', {
          name: namedByFacts('Show applied', '1'),
        })
        expect(
          fetchMock.mock.calls.filter(([request]) => new URL(String(request)).pathname === path),
        ).toHaveLength(hasDistinctLabel ? 1 : 0)
        await userEvent.click(appliedToggle)
        const appliedValue = screen.getByRole('button', {
          name: `Remove ${declaration.label}: ${storedValue}`,
        })
        expect(appliedValue).toBeVisible()
        expect(screen.queryByRole('group', { name: `${declaration.label} picker` })).toBeNull()
        expect(
          fetchMock.mock.calls.filter(([request]) => new URL(String(request)).pathname === path),
        ).toHaveLength(hasDistinctLabel ? 1 : 0)
        if (isFailure) {
          release(capturedRejection(REJECTED_VOCABULARY))
          await waitFor(() =>
            expect(
              restoredClient.getQueryState(declaration.optionSource.queryOptions('').queryKey)
                ?.status,
            ).toBe('error'),
          )
        }
        if (!hasDistinctLabel || isFailure) {
          await userEvent.click(screen.getByRole('button', { name: declaration.label }))
          expect(await screen.findByText('Loading options…')).toBeInTheDocument()
        }
        release(new Response(JSON.stringify(capture.response)))
        expect(
          await screen.findByRole('button', {
            name: `Remove ${declaration.label}: ${restoredLabel}`,
          }),
        ).toBe(appliedValue)
        if (!hasDistinctLabel || isFailure) {
          expect(
            await screen.findByRole('option', {
              name: (name) => name.startsWith(capture.firstLabel),
            }),
          ).toBeInTheDocument()
        }
        expect(
          fetchMock.mock.calls.filter(([request]) => new URL(String(request)).pathname === path),
        ).toHaveLength(isFailure ? 2 : 1)
        restoredView.unmount()
        restoredClient.clear()
      }
    },
  )

  it('requests only the vocabularies its labels need when every chip is restored', async () => {
    const declarations = declaredItemFilters({ canListWeapons: true }).filter(
      (declaration) => declaration.kind === 'multi',
    )
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const path = new URL(String(request)).pathname
      const capture = declaredVocabularyResponses[path]
      if (!capture) expect(path).toBe('/v1/items')
      return Promise.resolve(
        new Response(
          JSON.stringify(capture?.response ?? { total: 0, limit: 200, offset: 0, items: [] }),
        ),
      )
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const view = render(
      <QueryClientProvider client={client}>
        <ItemPickerHarness />
      </QueryClientProvider>,
    )
    for (const declaration of declarations) {
      const capture = declaredVocabularyResponses[declaration.optionSource.request.path]
      await userEvent.click(await screen.findByRole('button', { name: declaration.label }))
      await userEvent.click(
        await screen.findByRole('option', {
          name: (name) => name.startsWith(capture.firstLabel),
        }),
      )
    }
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([request]) => {
          const parameters = new URL(String(request)).searchParams
          return Object.values(ITEM_LIST_FILTERS).every(({ parameter }) =>
            parameters.has(parameter),
          )
        }),
      ).toBe(true),
    )
    view.unmount()
    client.clear()
    resetPersistedStateForTests()
    fetchMock.mockClear()
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ItemPickerHarness />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(resourceResultCount()).toHaveTextContent('0 results'))
    expect(
      fetchMock.mock.calls.map(([request]) => new URL(String(request)).pathname).sort(),
    ).toEqual(['/v1/crafting-systems', '/v1/effects', '/v1/items', '/v1/quests'])
  })

  it('labels restored typed bonuses before opening the picker without requesting vocabulary', async () => {
    const stat = effectPageResponse.effects.find(
      (row) => row.kind === 'stat' && row.bonus_types.length > 0,
    )!
    const label = `${stat.name} (${stat.bonus_types[0].name})`
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
      const path = new URL(String(request)).pathname
      expect(['/v1/items', '/v1/effects']).toContain(path)
      return Promise.resolve(
        new Response(
          JSON.stringify(
            path === '/v1/effects'
              ? effectPageResponse
              : { total: 0, limit: 200, offset: 0, items: [] },
          ),
        ),
      )
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const view = render(
      <QueryClientProvider client={client}>
        <ItemPickerHarness />
      </QueryClientProvider>,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Bonuses' }))
    const statOption = await screen.findByRole('option', {
      name: (name) => name.startsWith(stat.name),
    })
    await userEvent.click(within(statOption).getByText(matchingFacts('Stat', 'Any type')))
    await userEvent.click(screen.getByRole('option', { name: (name) => name.startsWith(label) }))
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([request]) =>
          new URL(String(request)).searchParams.has('bonus'),
        ),
      ).toBe(true),
    )
    view.unmount()
    client.clear()
    resetPersistedStateForTests()
    fetchMock.mockClear()
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ItemPickerHarness />
      </QueryClientProvider>,
    )
    await userEvent.click(
      await screen.findByRole('button', { name: namedByFacts('Show applied', '1') }),
    )
    expect(
      fetchMock.mock.calls.some(([request]) => new URL(String(request)).pathname === '/v1/effects'),
    ).toBe(false)
    expect(screen.getByRole('button', { name: `Remove Bonuses: ${label}` })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Bonuses' }))
    expect(
      await screen.findByRole('option', { name: (name) => name.startsWith(label), selected: true }),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: `Remove Bonuses: ${label}` })).toBeVisible()
    const vocabularyRequests = fetchMock.mock.calls
      .map(([request]) => new URL(String(request)))
      .filter((url) => url.pathname === '/v1/effects')
    expect(vocabularyRequests).toHaveLength(1)
    expect(vocabularyRequests[0].searchParams.has('q')).toBe(false)
  })

  it.each(
    declaredItemFilters({ canListWeapons: true }).filter(
      (declaration) => declaration.kind === 'multi',
    ),
  )(
    '$key loads its options on open, shows loading and names its path on failure',
    async (declaration) => {
      const { path } = declaration.optionSource.request
      const capture = declaredVocabularyResponses[path]
      expect(capture, 'Missing captured vocabulary for ' + path).toBeDefined()
      let release: (response: Response) => void = () => {
        throw new Error('No pending vocabulary request')
      }
      const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((request) => {
        const requestedPath = new URL(String(request)).pathname
        if (requestedPath === path)
          return new Promise<Response>((resolve) => {
            release = resolve
          })
        expect(requestedPath).toBe('/v1/items')
        return Promise.resolve(
          new Response(JSON.stringify({ total: 0, limit: 200, offset: 0, items: [] })),
        )
      })
      for (const isFailure of [false, true]) {
        fetchMock.mockClear()
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
        const view = render(
          <QueryClientProvider client={client}>
            <ItemPickerHarness />
          </QueryClientProvider>,
        )
        await waitFor(() => expect(resourceResultCount()).toHaveTextContent('0 results'))
        expect(
          fetchMock.mock.calls.some(([request]) => new URL(String(request)).pathname === path),
        ).toBe(false)
        await userEvent.click(screen.getByRole('button', { name: declaration.label }))
        expect(screen.getByText('Loading options…')).toBeInTheDocument()
        release(
          isFailure
            ? capturedRejection(REJECTED_VOCABULARY)
            : new Response(JSON.stringify(capture.response)),
        )
        if (isFailure) {
          expect(
            await screen.findByText('Could not load ' + declaration.label + ' options.'),
          ).toBeInTheDocument()
          const report = screen.getByRole('link', { name: 'Report a bug' })
          expect(new URL(report.getAttribute('href')!).searchParams.get('title')).toContain(path)
        } else {
          expect(
            await screen.findByRole('option', {
              name: (name) => name.startsWith(capture.firstLabel),
            }),
          ).toBeInTheDocument()
        }
        expect(
          fetchMock.mock.calls.filter(([request]) => new URL(String(request)).pathname === path),
        ).toHaveLength(1)
        view.unmount()
        client.clear()
      }
    },
  )
})
