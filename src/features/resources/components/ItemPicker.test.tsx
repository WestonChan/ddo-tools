import * as reader from '../../../lib/searchWords'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  fireEvent,
  renderHook,
  screen,
  waitFor,
  within,
  render as renderComponent,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import {
  slugFromPathSegment,
  ApiError,
  API_HTTP_ERROR,
  type ServedAugmentSlotType,
} from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as vocabularies from '../queries/itemFilterVocabularies'
import {
  ITEM_LIST_FILTERS,
  EMPTY_ITEM_FILTERS,
  DEFAULT_ITEM_MATCH_SOURCES,
  ITEM_COLUMN_KEYS,
  itemListParameters,
  type ItemListFilters,
  type ItemMatchSources,
} from '../queries/itemList'
import rejectedSort from '../../../lib/api/fixtures/rejected-sort.json'
import rejectedItemParameter from '../../../lib/api/fixtures/rejected-item-parameter.json'
import abilitiesResponse from '../queries/fixtures/weapon-abilities.json'
import materialsResponse from '../queries/fixtures/item-materials.json'
import socketsResponse from '../queries/fixtures/augment-slot-types-filter-families.json'
import craftingResponse from '../queries/fixtures/crafting-systems.json'
import capturedGroupsResponse from '../queries/fixtures/effects-page-groups.json'
import capturedSetPageResponse from '../queries/fixtures/sets-page.json'
import mightyResponse from '../queries/fixtures/effects-page-mighty.json'
import strengthResponse from '../queries/fixtures/effects-page-strength.json'
import spellsightResponse from '../queries/fixtures/effects-page-spellsight.json'
import { HoverCardProvider } from '../../../components'
import { slotName } from './detail/slotName'
import levelPage from '../queries/fixtures/data-build-search-level.json'
import ringPage from '../queries/fixtures/data-build-search-ring.json'
import type { ApiItemRow } from '../../../lib/api'
import { useItemSearchQuery } from '../queries/useItems'
import { ItemPicker } from './ItemPicker'
import {
  toAugmentSlotType,
  toItemSummary,
  type EffectVocabularyRow,
  type ItemSummary,
} from '../queries/items'
import { resetPersistedStateForTests } from '../../../lib/persistedState'
import { useResourceListState } from '../resourceListState'
import { cardNameIn } from '../../../test/cardNameIn'
import { matchingFacts, namedByFacts } from '../../../test/matchingFacts'

const capturedGroups = apiFixture(capturedGroupsResponse)
const originalFetch = globalThis.fetch
const capturedSetPage = apiFixture(capturedSetPageResponse)
const capturedSocketTypes = (
  apiFixture(socketsResponse).augment_slot_types as ServedAugmentSlotType[]
).map(toAugmentSlotType)

const navigateMock = vi.fn()
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigateMock }))

function itemRow(overrides: Partial<ItemSummary> = {}): ItemSummary {
  return {
    slug: slugFromPathSegment('test-1')!,
    name: 'Bloodstone',
    equipmentSlot: 'Trinket',
    category: 'Jewelry',
    minimumLevel: 12,
    pack: 'Vault of Night',
    isRaidLoot: true,
    isRareLoot: false,
    isLegacy: false,
    matched: null,
    ...overrides,
  }
}

const SAMPLE_ITEMS = [
  itemRow(),
  itemRow({
    slug: slugFromPathSegment('test-2')!,
    name: 'Cloak of Night',
    equipmentSlot: 'Back',
    pack: 'Shadowfell',
    isRaidLoot: false,
  }),
  itemRow({
    slug: slugFromPathSegment('test-3')!,
    name: 'Ring of Spell Storing',
    equipmentSlot: 'Ring',
    isRaidLoot: false,
    isRareLoot: true,
  }),
]
let pageState: {
  data: { total: number; items: ItemSummary[] } | undefined
  isPending: boolean
  isFetching: boolean
  isPlaceholderData?: boolean
  fetchStatus?: 'idle' | 'fetching' | 'paused'
  error: Error | null
  isFetchNextPageError?: boolean
  isFetchingNextPage?: boolean
} = { data: { total: 93, items: SAMPLE_ITEMS }, isPending: false, isFetching: false, error: null }
const useItemPageMock = vi.fn(
  (...request: [ItemListFilters, string, ItemMatchSources, unknown]) => {
    void request
    return pageState
  },
)
const fetchNextPageMock = vi.fn()
const EFFECT_ROWS: EffectVocabularyRow[] = [
  {
    slug: slugFromPathSegment('test-1')!,
    name: 'Charisma',
    kind: 'stat',
    matchedAlias: null,

    item_count: 1,
    augment_count: 0,
    set_count: 0,
    bonus_types: [
      { name: 'Insightful', item_count: 1 },
      { name: 'Quality', item_count: 1 },
    ],
  },
  {
    slug: slugFromPathSegment('test-2')!,
    name: 'Strength',
    kind: 'stat',
    matchedAlias: null,

    item_count: 1,
    augment_count: 0,
    set_count: 0,
    bonus_types: [],
  },
  {
    slug: slugFromPathSegment('test-3')!,
    name: 'Vorpal',
    kind: 'effect',
    matchedAlias: null,

    item_count: 1,
    augment_count: 0,
    set_count: 0,
    bonus_types: [],
  },
]
function effectVocabularyPage(searchQuery: string): {
  data: { total: number; rows: EffectVocabularyRow[] }
} {
  return {
    data: {
      total: 2162,
      rows: searchQuery
        ? EFFECT_ROWS.filter((row) => row.name.toLowerCase().includes(searchQuery.toLowerCase()))
        : EFFECT_ROWS,
    },
  }
}
const effectVocabularyMock = vi.fn(effectVocabularyPage)
const setVocabularyMock = vi.fn((searchQuery: string) => ({
  data: {
    rows: capturedSetPage.sets
      .filter((set) => set.name.toLowerCase().includes(searchQuery.toLowerCase()))
      .map((set) => set.name),
    total: capturedSetPage.total,
  },
}))

vi.mock('../queries/useItems', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../queries/useItems')>()),
  useItemPage: (
    filters: ItemListFilters,
    query: string,
    matchSources: ItemMatchSources,
    sort: unknown,
  ) => {
    const state = useItemPageMock(filters, query, matchSources, sort)
    return {
      ...state,
      data: state.data ? { pages: [state.data], pageParams: [0] } : undefined,
      fetchNextPage: fetchNextPageMock,
    }
  },
}))

vi.mock('../queries/items', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../queries/items')>()),
  fetchEffectVocabulary: (search: string) => Promise.resolve(effectVocabularyMock(search).data),
}))
vi.mock('../queries/sets', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../queries/sets')>()),
  fetchSetVocabulary: (search: string) => Promise.resolve(setVocabularyMock(search).data),
}))

function render(
  ...[component, options]: Parameters<typeof renderComponent>
): ReturnType<typeof renderComponent> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(vocabularies.equipmentSlotNamesQueryOptions().queryKey, [
    'Back',
    'Ring',
    'Trinket',
  ])
  client.setQueryData(vocabularies.adventurePackNamesQueryOptions().queryKey, [
    'Shadowfell',
    'Vault of Night',
  ])
  client.setQueryData(vocabularies.raidQuestsQueryOptions().queryKey, [
    { slug: slugFromPathSegment('test-7')!, name: 'The Raid' },
    { slug: slugFromPathSegment('test-8')!, name: 'Empty Raid' },
  ])
  client.setQueryData(
    vocabularies.effectVocabularyQueryOptions('').queryKey,
    effectVocabularyMock('').data,
  )
  client.setQueryData(
    vocabularies.setVocabularyQueryOptions('').queryKey,
    setVocabularyMock('').data,
  )
  client.setQueryData(
    vocabularies.weaponAbilitiesQueryOptions().queryKey,
    apiFixture(abilitiesResponse).weapon_abilities,
  )
  client.setQueryData(
    vocabularies.itemMaterialsQueryOptions().queryKey,
    materialsResponse.item_materials,
  )
  client.setQueryData(vocabularies.socketTypesQueryOptions().queryKey, capturedSocketTypes)
  client.setQueryData(
    vocabularies.craftingSystemVocabularyQueryOptions().queryKey,
    apiFixture(craftingResponse).crafting_systems,
  )
  function Wrapper({ children }: { children: React.ReactNode }): React.JSX.Element {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
  return renderComponent(component, { ...options, wrapper: Wrapper })
}

beforeEach(() => {
  vi.clearAllMocks()
  effectVocabularyMock.mockImplementation(effectVocabularyPage)
  setVocabularyMock.mockClear()
  useItemPageMock.mockImplementation((...request) => {
    void request
    return pageState
  })
  fetchNextPageMock.mockClear()
  pageState = {
    data: { total: 93, items: SAMPLE_ITEMS },
    isPending: false,
    isFetching: false,
    error: null,
  }
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function renderItemPicker(): void {
  render(<ItemPickerHarness />)
}

function ItemPickerHarness(): React.JSX.Element {
  const query = useItemSearchQuery(useResourceListState('items').searchQuery)
  return <ItemPicker category="items" activeSearchQuery={query} selectedItemSlug={null} />
}

function latestFilters(): ItemListFilters {
  return useItemPageMock.mock.lastCall![0]
}

function resourceResultCount(): HTMLElement {
  return document.querySelector<HTMLElement>('.resources-result-count')!
}

describe('ItemPicker server-backed filters', () => {
  it('marks a visible minimum level without repeating it in the note', async () => {
    renderItemPicker()
    pageState.data = {
      total: levelPage.total,
      items: levelPage.items.map((row) => toItemSummary(apiFixture(row) as ApiItemRow)),
    }
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search items' }), {
      target: { value: '29' },
    })
    await waitFor(() => expect(useItemPageMock.mock.lastCall?.[1]).toBe('29'))
    expect(document.querySelector('.ledger-row mark')).toHaveTextContent('29')
    expect(document.querySelector('.resources-item-reasons')).toBeNull()
  })
  it('marks returned slots and reasons through a delayed search and clears them immediately', async () => {
    renderItemPicker()
    const search = screen.getByRole('searchbox', { name: 'Search items' })
    pageState.data = {
      total: ringPage.total,
      items: ringPage.items.map((row) => toItemSummary(apiFixture(row) as ApiItemRow)),
    }
    fireEvent.change(search, { target: { value: 'ring wisdom' } })
    await waitFor(() => expect(useItemPageMock.mock.lastCall?.[1]).toBe('ring wisdom'))
    const marks = (): (string | undefined)[] =>
      Array.from(document.querySelectorAll('.ledger-row mark'), (mark) =>
        mark.textContent?.toLowerCase(),
      )
    expect(marks()).toEqual(ringPage.items.flatMap(() => ['wisdom', 'ring']))
    pageState.isPlaceholderData = true
    const readings = vi.spyOn(reader, 'searchText')
    const ranges = vi.spyOn(reader, 'searchRanges')
    fireEvent.change(search, { target: { value: 'ring wisdoms' } })
    expect([readings.mock.calls.length, ranges.mock.calls.length]).toEqual([0, 0])
    readings.mockRestore()
    ranges.mockRestore()
    fireEvent.change(search, { target: { value: 'cloak' } })
    await waitFor(() => expect(useItemPageMock.mock.lastCall?.[1]).toBe('cloak'))
    expect(marks()).toContain('wisdom')
    fireEvent.change(search, { target: { value: '' } })
    expect(marks()).toEqual([])
    expect(document.querySelector('.resources-item-reasons')).toBeNull()
  })
  it('shows chips and the response total', () => {
    renderItemPicker()
    const chipRow = document.querySelector('.filter-chip-row') as HTMLElement
    expect(
      within(chipRow)
        .getAllByRole('button')
        .map((button) => button.getAttribute('data-tip')),
    ).toEqual([
      'ML range',
      ...Object.values(ITEM_LIST_FILTERS).map((entry) => entry.label),
      'Rare only',
      'Raid only',
    ])
    expect(
      screen.getByRole('button', { name: 'Minimum level' }).querySelector('.filter-chip-text'),
    ).toHaveTextContent('ML')
    expect(resourceResultCount()).toHaveTextContent(/^93 results$/)
    expect(resourceResultCount().closest('.filter-applied-toggle-row')).not.toBeNull()
    expect(screen.getByRole('table', { name: 'items list' })).toBeInTheDocument()
  })

  it('shows loot status only in the Raid and Rare cells', () => {
    renderItemPicker()
    for (const [name, raid, rare] of [
      ['Bloodstone', 'Yes', '—'],
      ['Cloak of Night', '—', '—'],
      ['Ring of Spell Storing', '—', 'Yes'],
    ]) {
      const cells = within(screen.getByRole('row', { name: new RegExp(name) })).getAllByRole('cell')
      expect(cells[0]).toHaveTextContent(name)
      expect(cells[0]).not.toHaveTextContent(/Raid|Rare/)
      expect(cells[0].querySelector('.resources-chip')).toBeNull()
      expect(cells[4]).toHaveTextContent(raid)
      expect(cells[5]).toHaveTextContent(rare)
    }
  })

  it('keeps the result count on the applied line with and without filters', async () => {
    const view = render(<ItemPickerHarness />)
    const search = screen.getByRole('searchbox', { name: 'Search items' })
    const count = resourceResultCount()
    expect(count).toHaveTextContent(/^93 results$/)
    const appliedLine = count.closest('.filter-applied-toggle-row')
    expect(appliedLine).not.toBeNull()
    expect(appliedLine).not.toHaveTextContent('Show applied')
    expect(count).toHaveAttribute('aria-live', 'polite')
    expect(search).toHaveAttribute('aria-describedby', count.id)

    await userEvent.click(screen.getByRole('button', { name: 'Rare only' }))
    pageState = {
      data: { total: 1, items: [SAMPLE_ITEMS[2]] },
      isPending: false,
      isFetching: false,
      error: null,
    }
    view.rerender(<ItemPickerHarness />)
    const singularCount = resourceResultCount()
    expect(singularCount).toHaveTextContent(/^1 result$/)
    expect(singularCount.closest('.filter-applied-toggle-row')).toBe(appliedLine)
    expect(
      within(appliedLine as HTMLElement).getByRole('button', {
        name: namedByFacts('Show applied', '1'),
      }),
    ).toBeInTheDocument()
    expect(search).toHaveAttribute('aria-describedby', singularCount.id)
  })

  it('shows a large response total without grouping separators', () => {
    pageState = {
      data: { total: 8084, items: SAMPLE_ITEMS },
      isPending: false,
      isFetching: false,
      error: null,
    }
    renderItemPicker()
    expect(resourceResultCount()).toHaveTextContent(/^8084 results$/)
    expect(resourceResultCount().querySelector('.num')).toHaveTextContent('8084')
  })

  it('renders exactly the columns the item sort map declares', () => {
    renderItemPicker()
    const renderedColumnKeys = screen
      .getAllByRole('columnheader')
      .map((header) => header.dataset.columnKey)
    expect([...renderedColumnKeys].sort()).toEqual([...ITEM_COLUMN_KEYS].sort())
  })

  it('restores resized and moved columns in a new tab', async () => {
    const view = render(<ItemPickerHarness />)
    const headerKeys = (): (string | undefined)[] =>
      screen.getAllByRole('columnheader').map((header) => header.dataset.columnKey)
    const originalOrder = headerKeys()
    const originalMlFlex = screen.getByRole('columnheader', { name: /ML/ }).style.flex
    fireEvent.pointerDown(screen.getByRole('separator', { name: 'Resize ML' }), {
      button: 0,
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
    })
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 200 })
    fireEvent.pointerUp(window, { pointerId: 1 })
    const resizedMlFlex = screen.getByRole('columnheader', { name: /ML/ }).style.flex
    expect(resizedMlFlex).not.toBe(originalMlFlex)
    act(() => screen.getByRole('columnheader', { name: /ML/ }).focus())
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}')
    const movedOrder = headerKeys()
    expect(movedOrder).not.toEqual(originalOrder)

    view.unmount()
    sessionStorage.clear()
    resetPersistedStateForTests()
    render(<ItemPickerHarness />)

    expect(headerKeys()).toEqual(movedOrder)
    expect(screen.getByRole('columnheader', { name: /ML/ }).style.flex).toBe(resizedMlFlex)
  })

  it('renders Raid and Rare as sortable headers that can still be focused and moved', () => {
    renderItemPicker()
    for (const label of ['Raid', 'Rare']) {
      const header = screen.getByRole('columnheader', { name: new RegExp(label) })
      expect(header).toHaveAttribute('aria-sort', 'none')
      expect(header).toHaveAttribute('aria-description', expect.stringContaining('M'))
    }
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('columnheader', { name: 'ML' })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
  })

  it('does not label previous rows as results while a filtered retry is paused', async () => {
    const view = render(<ItemPickerHarness />)
    await userEvent.click(screen.getByRole('button', { name: 'Rare only' }))
    pageState = {
      data: { total: 93, items: SAMPLE_ITEMS },
      isPending: false,
      isFetching: false,
      isPlaceholderData: true,
      fetchStatus: 'paused',
      error: null,
    }
    view.rerender(<ItemPickerHarness />)
    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(resourceResultCount()).toHaveTextContent('Loading…')
  })

  it('remembers scrolling while the next result set shows placeholder rows', async () => {
    const view = render(<ItemPickerHarness />)
    const session = renderHook(() => useResourceListState('items'))
    const initialBody = view.container.querySelector<HTMLElement>('.ledger-body')!
    initialBody.scrollTop = 340
    fireEvent.scroll(initialBody)
    expect(session.result.current.scrollTop).toBe(340)

    pageState = {
      data: { total: 93, items: SAMPLE_ITEMS },
      isPending: false,
      isFetching: true,
      isPlaceholderData: true,
      error: null,
    }
    await userEvent.click(screen.getByRole('button', { name: 'Rare only' }))
    expect(screen.getByText('Loading…')).toBeInTheDocument()
    const placeholderBody = view.container.querySelector<HTMLElement>('.ledger-body')!
    placeholderBody.scrollTop = 224
    fireEvent.scroll(placeholderBody)
    expect(session.result.current.scrollTop).toBe(224)

    pageState = {
      data: { total: 1, items: [SAMPLE_ITEMS[2]] },
      isPending: false,
      isFetching: false,
      error: null,
    }
    view.rerender(<ItemPickerHarness />)
    expect(session.result.current.scrollTop).toBe(224)
  })

  it('passes slot, two bonuses, set bonuses, raid, range, rare and search to one page hook', async () => {
    const user = userEvent.setup()
    renderItemPicker()
    await user.click(screen.getByRole('button', { name: 'Gear slot' }))
    await user.click(screen.getByRole('option', { name: 'Back' }))
    await user.click(screen.getByRole('option', { name: 'Ring' }))
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    await user.click(screen.getByRole('option', { name: /Strength/ }))
    await user.click(screen.getByRole('option', { name: /Vorpal/ }))
    await user.click(screen.getByRole('checkbox', { name: 'Include set bonuses' }))
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    await user.click(screen.getByRole('button', { name: 'Raid' }))
    await user.click(screen.getByRole('option', { name: /The Raid/ }))
    await user.click(screen.getByRole('button', { name: 'Raid' }))
    await user.click(screen.getByRole('button', { name: 'Minimum level' }))
    await user.type(screen.getByRole('spinbutton', { name: 'Min ML' }), '20')
    await user.type(screen.getByRole('spinbutton', { name: 'Max ML' }), '32{Enter}')
    expect(screen.getByRole('button', { name: 'Minimum level: 20–32' })).toHaveTextContent('20–32')
    await user.click(screen.getByRole('button', { name: 'Rare only' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search items' }), {
      target: { value: 'torc' },
    })
    await waitFor(() => expect(useItemPageMock.mock.lastCall?.[1]).toBe('torc'))
    expect(useItemPageMock.mock.lastCall?.[3]).toBeNull()
    expect(screen.getByRole('columnheader', { name: 'ML' })).toHaveAttribute('aria-sort', 'none')
    expect(latestFilters()).toEqual({
      ...EMPTY_ITEM_FILTERS,
      ml: { min: '20', max: '32' },
      slot: ['Back', 'Ring'],
      bonuses: ['Strength', 'Vorpal'],
      bonusMatch: 'any',
      set: [],
      setMatch: 'any',
      pack: [],
      raid: ['test-7'],
      isRareOnly: true,
      isRaidOnly: false,
    })
    expect(useItemPageMock.mock.lastCall?.[2]).toMatchObject({ includesSetBonuses: true })
    await user.click(screen.getByRole('button', { name: namedByFacts('Show applied', '7') }))
    expect(
      Array.from(document.querySelectorAll('.filter-applied-label'), (label) => label.textContent),
    ).toEqual(['ML', 'Gear slot', 'Bonuses, any', 'Raid', 'Show'])
    await user.click(screen.getByRole('button', { name: 'Remove Gear slot: Back' }))
    expect(latestFilters().slot).toEqual(['Ring'])
  }, 10000)

  it('labels applied match modes and resets them with Clear filters', async () => {
    const user = userEvent.setup()
    renderItemPicker()
    await user.click(screen.getByRole('button', { name: 'Gear slot' }))
    expect(screen.queryByRole('button', { name: 'All' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    expect(screen.getByRole('button', { name: 'Any' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByRole('button', { name: 'All' }))
    expect(latestFilters().bonusMatch).toBe('all')
    await user.click(screen.getByRole('option', { name: /Strength/ }))
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    await user.click(screen.getByRole('button', { name: namedByFacts('Show applied', '1') }))
    expect(screen.getByText(matchingFacts('Bonuses'))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    await user.click(screen.getByRole('option', { name: /Vorpal/ }))
    expect(screen.getByText(matchingFacts('Bonuses', 'all'))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(latestFilters().bonusMatch).toBe('any')
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    expect(screen.getByRole('button', { name: 'Any' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('opens a Socket card from the cached options without fetching', async () => {
    const socket = capturedSocketTypes.find((row) => row.crafting_system)!
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render(
      <HoverCardProvider>
        <ItemPickerHarness />
      </HoverCardProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Socket' }))
    const option = (await screen.findByText(socket.label)).closest('[role="option"]')!
    fireEvent.pointerMove(cardNameIn(option), { pointerType: 'mouse' })
    const card = await screen.findByRole('dialog')
    expect(within(card).getByText(slotName(socket))).toBeVisible()
    expect(within(card).getByText(socket.crafting_system!.name)).toBeVisible()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('expands a stat into type choices and replaces Any type with a chosen type', async () => {
    const user = userEvent.setup()
    renderItemPicker()
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    expect(screen.getByRole('option', { name: /Charisma.*Stat/ })).toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: /Charisma.*Stat/ }))
    expect(latestFilters().bonuses).toEqual(['Charisma'])
    await user.hover(screen.getByRole('option', { name: /Charisma.*Stat/ }))
    await user.click(
      within(screen.getByRole('option', { name: /Charisma.*Stat/ })).getByText(
        matchingFacts('Stat', 'Any type'),
      ),
    )
    await user.click(screen.getByRole('option', { name: /Charisma \(Insightful\)/ }))
    expect(latestFilters().bonuses).toEqual(['Charisma:Insightful'])
    expect(itemListParameters(latestFilters(), '', DEFAULT_ITEM_MATCH_SOURCES).bonus).toEqual([
      'Charisma:Insightful',
    ])
    await user.click(screen.getByRole('option', { name: /Charisma.*Stat/ }))
    expect(latestFilters().bonuses).toEqual(['Charisma'])
  })

  it('lists a captured group by kind and sends its name as a bonus filter', async () => {
    const group = capturedGroups.effects.find((row) => row.kind === 'group')
    expect(group).toBeDefined()
    effectVocabularyMock.mockImplementation(() => ({
      data: {
        total: capturedGroups.total,
        rows: [{ ...group!, kind: 'group', matchedAlias: null }, ...EFFECT_ROWS],
      },
    }))
    renderItemPicker()
    await userEvent.click(screen.getByRole('button', { name: 'Bonuses' }))
    await userEvent.click(
      screen.getByRole('option', {
        name: (name) => name.startsWith(group!.name) && name.includes('Group'),
      }),
    )
    expect(itemListParameters(latestFilters(), '', DEFAULT_ITEM_MATCH_SOURCES).bonus).toEqual([
      group!.name,
    ])
  })

  it.each([
    ['mighty', mightyResponse],
    ['strength', strengthResponse],
    ['spellsight', spellsightResponse],
  ])(
    'shows only the captured alias matches for %s and selects the canonical name',
    async (query, response) => {
      expect(globalThis.fetch, 'fetch is restored between alias cases').toBe(originalFetch)
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(response)))
      const { fetchEffectVocabulary } =
        await vi.importActual<typeof import('../queries/items')>('../queries/items')
      const vocabulary = await fetchEffectVocabulary(query)
      effectVocabularyMock.mockImplementation((searchQuery) => ({
        data: searchQuery === query ? vocabulary : { rows: [], total: 0 },
      }))
      renderItemPicker()
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Bonuses' }))
      await user.type(screen.getByRole('combobox', { name: 'Bonuses' }), query)
      await waitFor(() =>
        expect(screen.getAllByRole('option')).toHaveLength(response.effects.length),
      )
      for (const captured of response.effects) {
        const option = screen.getByRole('option', {
          name: (name) => name.startsWith(captured.name),
        })
        if (captured.matched_alias !== null)
          expect(option).toHaveTextContent(`also: ${captured.matched_alias}`)
        else expect(option).not.toHaveTextContent('also:')
      }
      const captured =
        response.effects.find((row) => row.matched_alias !== null) ?? response.effects[0]
      await user.click(
        screen.getByRole('option', { name: (name) => name.startsWith(captured.name) }),
      )
      expect(itemListParameters(latestFilters(), '', DEFAULT_ITEM_MATCH_SOURCES).bonus).toEqual([
        captured.name,
      ])
    },
  )

  it('chooses Constitution Insight through the pointer caption and sends its typed bonus', async () => {
    const constitution = {
      ...EFFECT_ROWS[0],
      slug: slugFromPathSegment('test-99')!,
      name: 'Constitution',

      bonus_types: [{ name: 'Insight', item_count: 1 }],
    }
    effectVocabularyMock.mockImplementation((searchQuery) => ({
      data: {
        total: 2162,
        rows: searchQuery ? [] : [constitution, ...EFFECT_ROWS],
      },
    }))
    const user = userEvent.setup()
    renderItemPicker()
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    const constitutionRow = screen.getByRole('option', { name: /Constitution.*Stat/ })
    await user.hover(constitutionRow)
    await user.click(within(constitutionRow).getByText(matchingFacts('Stat', 'Any type')))
    expect(screen.getByRole('option', { name: /Constitution \(Insight\)/ })).toBeInTheDocument()
    await user.click(within(constitutionRow).getByText(matchingFacts('Stat', 'Any type')))
    expect(screen.queryByRole('option', { name: /Constitution \(Insight\)/ })).toBeNull()
    await user.click(within(constitutionRow).getByText(matchingFacts('Stat', 'Any type')))
    await user.click(screen.getByRole('option', { name: /Constitution \(Insight\)/ }))
    expect(itemListParameters(latestFilters(), '', DEFAULT_ITEM_MATCH_SOURCES).bonus).toEqual([
      'Constitution:Insight',
    ])
  })

  it('keeps selected type labels during remote search and counts the full vocabulary', async () => {
    const user = userEvent.setup()
    renderItemPicker()
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    expect(document.querySelector('.combobox-footer')).toHaveTextContent('3 of 2,162')
    await user.click(
      within(screen.getByRole('option', { name: /Charisma.*Stat/ })).getByText(
        matchingFacts('Stat', 'Any type'),
      ),
    )
    await user.click(screen.getByRole('option', { name: /Charisma \(Insightful\)/ }))
    await user.type(screen.getByRole('combobox', { name: 'Bonuses' }), 'vorpal')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1))
    expect(screen.getByRole('button', { name: 'Bonuses' })).toHaveAttribute(
      'data-tip',
      'Bonuses: Charisma (Insightful)',
    )
    expect(document.querySelector('.combobox-footer')).toHaveTextContent('1 of 2,162')
    await user.click(screen.getByRole('button', { name: namedByFacts('Show applied', '1') }))
    expect(
      screen.getByRole('button', { name: 'Remove Bonuses: Charisma (Insightful)' }),
    ).toBeInTheDocument()
  })

  it('pins a selected bonus to the top when reopening its picker', async () => {
    const user = userEvent.setup()
    renderItemPicker()
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    await user.click(screen.getByRole('option', { name: /Strength/ }))
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Strength')
  })

  it('shows one type or N types on a selected stat', async () => {
    const user = userEvent.setup()
    renderItemPicker()
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    await user.click(screen.getByRole('option', { name: /Charisma.*Stat/ }))
    await user.click(
      within(screen.getByRole('option', { name: /Charisma.*Stat/ })).getByText(
        matchingFacts('Stat', 'Any type'),
      ),
    )
    await user.click(screen.getByRole('option', { name: /Charisma \(Insightful\)/ }))
    expect(screen.getByRole('option', { name: /Charisma.*Stat.*Insightful/ })).toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: /Charisma \(Quality\)/ }))
    expect(latestFilters().bonuses).toEqual(['Charisma:Insightful', 'Charisma:Quality'])
    expect(screen.getByRole('option', { name: /Charisma.*Stat.*2 types/ })).toBeInTheDocument()
  })

  it('clears the remote search term when reopening Bonuses', async () => {
    const user = userEvent.setup()
    renderItemPicker()
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    await user.type(screen.getByRole('combobox', { name: 'Bonuses' }), 'charisma')
    await waitFor(() => expect(effectVocabularyMock.mock.lastCall?.[0]).toBe('charisma'))
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    expect(screen.getByRole('combobox', { name: 'Bonuses' })).toHaveValue('')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(EFFECT_ROWS.length))
  })

  it('lists each selected pack and raid in its applied group', async () => {
    const user = userEvent.setup()
    renderItemPicker()
    await user.click(screen.getByRole('button', { name: 'Pack' }))
    await user.click(screen.getByRole('option', { name: 'Shadowfell' }))
    await user.click(screen.getByRole('option', { name: 'Vault of Night' }))
    await user.click(screen.getByRole('button', { name: 'Raid' }))
    await user.click(screen.getByRole('option', { name: /The Raid/ }))
    await user.click(screen.getByRole('option', { name: /Empty Raid/ }))
    await user.click(screen.getByRole('button', { name: 'Raid' }))
    await user.click(screen.getByRole('button', { name: namedByFacts('Show applied', '4') }))
    expect(latestFilters().pack).toEqual(['Shadowfell', 'Vault of Night'])
    expect(latestFilters().raid).toEqual(['test-7', 'test-8'])
    expect(
      Array.from(document.querySelectorAll('.filter-applied-label'), (label) => label.textContent),
    ).toEqual(['Pack, any', 'Raid, any'])
    for (const name of ['Shadowfell', 'Vault of Night', 'The Raid', 'Empty Raid']) {
      expect(
        screen.getByRole('button', { name: new RegExp(`Remove (Pack|Raid): ${name}`) }),
      ).toBeInTheDocument()
    }
  })

  it('shares the crafting and color augment sources between the Bonuses and Set menus and restores their defaults', async () => {
    const user = userEvent.setup()
    renderItemPicker()
    const latestMatchSources = (): ItemMatchSources => useItemPageMock.mock.lastCall![2]
    expect(latestMatchSources()).toEqual(DEFAULT_ITEM_MATCH_SOURCES)
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    expect(screen.getByRole('checkbox', { name: 'Include crafting options' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Include color augments' })).not.toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: 'Include color augments' }))
    expect(latestMatchSources()).toEqual({
      ...DEFAULT_ITEM_MATCH_SOURCES,
      includesColorAugments: true,
    })
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))

    await user.click(screen.getByRole('button', { name: 'Set' }))
    expect(screen.queryByRole('checkbox', { name: 'Include set bonuses' })).toBeNull()
    expect(screen.getByRole('checkbox', { name: 'Include color augments' })).toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: 'Include crafting options' }))
    expect(latestMatchSources()).toEqual({
      ...DEFAULT_ITEM_MATCH_SOURCES,
      includesCraftingOptions: false,
      includesColorAugments: true,
    })
    await user.click(screen.getByRole('option', { name: capturedSetPage.sets[0].name }))
    await user.click(screen.getByRole('button', { name: 'Set' }))

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(latestMatchSources()).toEqual(DEFAULT_ITEM_MATCH_SOURCES)
  })

  it('picks multiple sets by name and sends Set All through the item query', async () => {
    const user = userEvent.setup()
    renderItemPicker()
    await user.click(screen.getByRole('button', { name: 'Set' }))
    const setNames = capturedSetPage.sets.map((set) => set.name)
    for (const name of setNames) await user.click(screen.getByRole('option', { name }))
    await user.click(screen.getByRole('button', { name: 'All' }))
    expect(latestFilters().set).toEqual(setNames)
    expect(latestFilters().setMatch).toBe('all')
    const parameters = itemListParameters(latestFilters(), '', DEFAULT_ITEM_MATCH_SOURCES)
    expect(parameters.set).toEqual(setNames)
    expect(parameters.set_match).toBe('all')
    await user.type(screen.getByRole('combobox', { name: 'Set' }), 'Legendary')
    await waitFor(() => expect(setVocabularyMock.mock.lastCall?.[0]).toBe('Legendary'))
    expect(screen.getByRole('option', { name: setNames[1] })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: setNames[0] })).toBeNull()
  })

  it('keeps API order during search and sends header sorting to the page hook', async () => {
    pageState = {
      data: {
        total: 2,
        items: [
          itemRow({ slug: slugFromPathSegment('test-2')!, name: 'Torc of Prince Raiyum-de II' }),
          itemRow({
            slug: slugFromPathSegment('test-1')!,
            name: '+3 Combustion Scorched Bastard Sword',
          }),
        ],
      },
      isPending: false,
      isFetching: false,
      error: null,
    }
    renderItemPicker()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search items' }), {
      target: { value: 'torc' },
    })
    await waitFor(() => expect(useItemPageMock.mock.lastCall?.[1]).toBe('torc'))
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('Torc of Prince')
    await userEvent.click(screen.getByRole('columnheader', { name: 'Name' }))
    expect(useItemPageMock.mock.lastCall?.[3]).toEqual({ key: 'name', direction: 'asc' })
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('Torc of Prince')
  })

  it('debounces rapid typing for at least 200ms before changing the page query', () => {
    vi.useFakeTimers()
    try {
      renderItemPicker()
      const search = screen.getByRole('searchbox', { name: 'Search items' })
      for (const query of ['r', 'ri', 'rin', 'ring']) {
        fireEvent.change(search, { target: { value: query } })
      }
      act(() => vi.advanceTimersByTime(199))
      expect(useItemPageMock.mock.lastCall?.[1]).toBe('')
      act(() => vi.advanceTimersByTime(51))
      expect(useItemPageMock.mock.lastCall?.[1]).toBe('ring')
      expect(new Set(useItemPageMock.mock.calls.map((request) => request[1]))).toEqual(
        new Set(['', 'ring']),
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps prior rows visible while a new request loads', () => {
    const { rerender } = render(<ItemPickerHarness />)
    pageState = {
      data: { total: 93, items: SAMPLE_ITEMS },
      isPending: false,
      isFetching: true,
      error: null,
    }
    rerender(<ItemPickerHarness />)
    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Bloodstone/ })).toBeInTheDocument()
  })

  it('keeps loaded rows and offers an inline retry when the next page fails', async () => {
    const view = render(<ItemPickerHarness />)
    pageState = {
      data: { total: 201, items: SAMPLE_ITEMS },
      isPending: false,
      isFetching: false,
      error: new Error('Page unavailable'),
      isFetchNextPageError: true,
    }
    view.rerender(<ItemPickerHarness />)
    expect(resourceResultCount()).toHaveTextContent(/^201 results$/)
    expect(screen.getByRole('row', { name: /Bloodstone/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(fetchNextPageMock).toHaveBeenCalledOnce()
  })

  it('keeps the response total visible while another page loads', () => {
    const view = render(<ItemPickerHarness />)
    pageState = {
      data: { total: 201, items: SAMPLE_ITEMS },
      isPending: false,
      isFetching: true,
      isFetchingNextPage: true,
      error: null,
    }
    view.rerender(<ItemPickerHarness />)
    expect(resourceResultCount()).toHaveTextContent(/^201 results$/)
    expect(screen.getByRole('row', { name: /Bloodstone/ })).toBeInTheDocument()
  })

  it('shows an empty raid as a normal empty result', async () => {
    useItemPageMock.mockImplementation((filters) =>
      filters.raid.includes('test-8')
        ? { data: { total: 0, items: [] }, isPending: false, isFetching: false, error: null }
        : pageState,
    )
    renderItemPicker()
    expect(resourceResultCount()).toHaveTextContent(/^93 results$/)
    await userEvent.click(screen.getByRole('button', { name: 'Raid' }))
    await userEvent.click(screen.getByRole('option', { name: /Empty Raid/ }))
    expect(latestFilters().raid).toEqual(['test-8'])
    expect(resourceResultCount()).toHaveTextContent(/^0 results$/)
    expect(screen.getByText('No items match your filters.')).toBeInTheDocument()
    expect(
      within(document.querySelector('.ledger-empty') as HTMLElement).getByRole('button', {
        name: 'Clear filters',
      }),
    ).toHaveClass('btn-ghost-sm')
  })

  it('calls out a search-only empty result without a Clear filters action', async () => {
    pageState = { data: { total: 0, items: [] }, isPending: false, isFetching: false, error: null }
    renderItemPicker()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search items' }), 'nothing')
    expect(screen.getByText('No items match your search.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  })

  it('opens the detail route from a ledger row', async () => {
    renderItemPicker()
    await userEvent.click(screen.getByRole('row', { name: /Bloodstone/ }))
    expect(navigateMock).toHaveBeenCalledWith({ to: '/resources/items/test-1' })
  })

  it('moves focus from search into rows and keeps it there on Escape without clearing the query', async () => {
    renderItemPicker()
    const search = screen.getByRole('searchbox', { name: 'Search items' })
    await userEvent.type(search, 'ring')
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('row', { name: /Bloodstone/ })).toHaveFocus()
    await userEvent.keyboard('{End}')
    expect(screen.getByRole('row', { name: /Ring of Spell Storing/ })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}{ArrowUp}')
    expect(screen.getByRole('row', { name: /Cloak of Night/ })).toHaveFocus()
    await userEvent.keyboard('{Home}')
    expect(screen.getByRole('row', { name: /Bloodstone/ })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('row', { name: /Bloodstone/ })).toHaveFocus()
    expect(search).toHaveValue('ring')
    search.focus()
    await userEvent.keyboard('{ArrowUp}')
    expect(screen.getByRole('row', { name: /Ring of Spell Storing/ })).toHaveFocus()
  })

  it('opens the focused result on Enter while keeping row focus', async () => {
    renderItemPicker()
    const search = screen.getByRole('searchbox', { name: 'Search items' })
    search.focus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(navigateMock).toHaveBeenCalledWith({ to: '/resources/items/test-2' })
    expect(search).not.toHaveFocus()
    expect(screen.getByRole('row', { name: /Cloak of Night/ })).toHaveFocus()
    await userEvent.keyboard('x')
    expect(search).toHaveValue('')
  })

  it('tabs from the header to one row and ignores vertical arrows on the header', async () => {
    renderItemPicker()
    const table = screen.getByRole('table', { name: 'items list' })
    const scrollBody = table.querySelector<HTMLElement>('.ledger-body')!
    expect(table).not.toHaveAttribute('tabindex')
    expect(scrollBody).not.toHaveAttribute('tabindex')
    expect(
      screen
        .getAllByRole('row')
        .filter((row) => row.classList.contains('ledger-row'))
        .filter((row) => row.tabIndex === 0),
    ).toHaveLength(1)
    const search = screen.getByRole('searchbox', { name: 'Search items' })
    const header = screen.getByRole('columnheader', { name: 'Name' })
    header.focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(header).toHaveFocus()
    await userEvent.tab()
    const row = screen.getByRole('row', { name: /Bloodstone/ })
    expect(row).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('row', { name: /Cloak of Night/ })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(navigateMock).toHaveBeenCalledWith({ to: '/resources/items/test-2' })
    expect(search).not.toHaveFocus()
  })

  it('does not navigate when results disappear and clears Escape in the search', async () => {
    const view = render(<ItemPickerHarness />)
    const search = screen.getByRole('searchbox', { name: 'Search items' })
    search.focus()
    pageState = {
      data: { total: 0, items: [] },
      isPending: false,
      isFetching: false,
      error: null,
    }
    view.rerender(<ItemPickerHarness />)
    await userEvent.keyboard('{Enter}{ArrowDown}')
    expect(search).toHaveFocus()
    expect(navigateMock).not.toHaveBeenCalled()
    expect(search).not.toHaveAttribute('aria-controls')
    expect(search).not.toHaveAttribute('aria-activedescendant')
    await userEvent.type(search, 'missing')
    await userEvent.keyboard('{Escape}')
    expect(search).toHaveValue('')
  })

  it('clears search text with Escape only when focus is in the search', async () => {
    renderItemPicker()
    const search = screen.getByRole('searchbox', { name: 'Search items' })
    await userEvent.type(search, 'ring')
    await userEvent.keyboard('{ArrowDown}{Escape}')
    expect(search).toHaveValue('ring')
    expect(screen.getByRole('row', { name: /Bloodstone/ })).toHaveFocus()
    search.focus()
    await userEvent.keyboard('{Escape}')
    expect(search).toHaveValue('')
  })

  it('keeps aria-controls on the scroll body without aria-activedescendant', async () => {
    renderItemPicker()
    const search = screen.getByRole('searchbox', { name: 'Search items' })
    const scrollBody = document.querySelector<HTMLElement>('.ledger-body')!
    expect(scrollBody).toHaveAttribute('role', 'rowgroup')
    expect(search).toHaveAttribute('aria-controls', scrollBody.id)
    expect(search).not.toHaveAttribute('aria-activedescendant')
    search.focus()
    await userEvent.keyboard('{ArrowDown}')
    const focusedRow = screen.getByRole('row', { name: /Bloodstone/ })
    expect(focusedRow).toHaveFocus()
    expect(search).not.toHaveAttribute('aria-activedescendant')
    expect(scrollBody.contains(focusedRow)).toBe(true)
    await userEvent.keyboard('{Escape}')
    expect(focusedRow).toHaveFocus()
    expect(search).not.toHaveAttribute('aria-activedescendant')
  })
})

describe('every declared filter control', () => {
  it('sends Dexterity from the Attack ability chip to the server', async () => {
    renderItemPicker()
    await userEvent.click(screen.getByRole('button', { name: 'Attack ability' }))
    await userEvent.click(
      screen.getByRole('option', { name: (name) => name.startsWith('Dexterity') }),
    )
    expect(latestFilters().attackAbility).toEqual(['Dexterity'])
    expect(
      itemListParameters(latestFilters(), '', DEFAULT_ITEM_MATCH_SOURCES).attack_ability,
    ).toEqual(['Dexterity'])
  })

  it.each(Object.entries(ITEM_LIST_FILTERS))(
    '%s offers only its declared match control and clears with the other filters',
    async (key, entry) => {
      renderItemPicker()
      const filterKey = key as keyof typeof ITEM_LIST_FILTERS
      await userEvent.click(screen.getByRole('button', { name: entry.label }))
      expect(screen.queryByLabelText(entry.label + ' match mode') !== null).toBe(
        entry.matchKey !== null,
      )
      if (entry.matchKey) await userEvent.click(screen.getByRole('button', { name: 'All' }))
      await userEvent.click(screen.getAllByRole('option')[0])
      expect(latestFilters()[filterKey]).toHaveLength(1)
      await userEvent.click(screen.getByRole('button', { name: 'Clear ' + entry.label }))
      expect(latestFilters()[filterKey]).toEqual([])
      if (entry.matchKey) expect(latestFilters()[entry.matchKey]).toBe('all')
      await userEvent.click(screen.getByRole('button', { name: entry.label }))
      await userEvent.click(screen.getAllByRole('option')[0])
      await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
      expect(latestFilters()).toEqual(EMPTY_ITEM_FILTERS)
    },
  )

  it.each(Object.entries(ITEM_LIST_FILTERS))(
    'removes a rejected %s value and keeps the rest',
    async (key, entry) => {
      const picker = (
        <StrictMode>
          <ItemPickerHarness />
        </StrictMode>
      )
      const view = render(picker)
      const filterKey = key as keyof typeof ITEM_LIST_FILTERS
      await userEvent.click(screen.getByRole('button', { name: entry.label }))
      if (entry.matchKey) await userEvent.click(screen.getByRole('button', { name: 'All' }))
      await userEvent.click(screen.getAllByRole('option')[0])
      expect(latestFilters()[filterKey]).toHaveLength(1)
      await userEvent.click(screen.getAllByRole('option')[1])
      expect(latestFilters()[filterKey]).toHaveLength(2)
      await userEvent.click(screen.getByRole('button', { name: entry.label }))
      const [stale, kept] = latestFilters()[filterKey]
      await userEvent.click(screen.getByRole('button', { name: namedByFacts('Show applied', '2') }))
      const appliedButtons = within(
        screen.getByRole('region', { name: 'Applied filters' }),
      ).getAllByRole('button')
      expect(appliedButtons).toHaveLength(2)
      const rejectedSelections = [stale, kept].map((value, index) => {
        const label = appliedButtons[index]
          .getAttribute('aria-label')!
          .slice(`Remove ${entry.label}: `.length)
        expect(label).toBeTruthy()
        if (entry.optionSource.restoredLabelSource === 'vocabulary') {
          expect(label).not.toBe(value)
        }
        return { value, label }
      })
      for (const { value: rejected, label: rejectedLabel } of rejectedSelections) {
        const responseErrorText = `unknown ${entry.parameter} ${JSON.stringify(rejected)}${key === 'bonuses' ? '' : `; accepted values: ${kept}`}`
        pageState = {
          ...pageState,
          error: new ApiError(API_HTTP_ERROR, 400, responseErrorText, { responseErrorText }),
        }
        view.rerender(
          <StrictMode>
            <ItemPickerHarness />
          </StrictMode>,
        )
        const notice = within(
          screen
            .getByText(`${entry.label}: "${rejectedLabel}" is no longer in the game data.`)
            .closest('[role="status"]') as HTMLElement,
        )
        expect(notice.getAllByRole('button')).toHaveLength(1)
        expect(notice.queryByRole('button', { name: 'Retry' })).toBeNull()
        expect(notice.queryByRole('link')).toBeNull()
        await userEvent.click(notice.getByRole('button', { name: `Remove from ${entry.label}` }))
        expect(latestFilters()[filterKey]).toEqual(rejected === stale ? [kept] : [])
        if (entry.matchKey)
          expect(latestFilters()[entry.matchKey]).toBe(rejected === stale ? 'all' : 'any')
        expect(screen.getByRole('searchbox', { name: 'Search items' })).toHaveFocus()
      }
    },
  )

  it('shows a rejected value below loaded rows when a later page fails', async () => {
    const view = render(
      <StrictMode>
        <ItemPickerHarness />
      </StrictMode>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Pack' }))
    await userEvent.click(screen.getByRole('option', { name: 'Shadowfell' }))
    await userEvent.click(screen.getByRole('option', { name: 'Vault of Night' }))
    await userEvent.click(screen.getByRole('button', { name: 'Pack' }))
    const responseErrorText = 'unknown pack "Shadowfell"; accepted values: Vault of Night'
    pageState = {
      ...pageState,
      isFetchNextPageError: true,
      error: new ApiError(API_HTTP_ERROR, 400, responseErrorText, { responseErrorText }),
    }
    view.rerender(
      <StrictMode>
        <ItemPickerHarness />
      </StrictMode>,
    )
    expect(screen.getByRole('row', { name: /Bloodstone/ })).toBeInTheDocument()
    const pageError = within(document.querySelector<HTMLElement>('.resources-page-error')!)
    expect(
      pageError.getByText('Pack: "Shadowfell" is no longer in the game data.'),
    ).toBeInTheDocument()
    expect(pageError.getAllByRole('button')).toHaveLength(1)
    expect(pageError.queryByRole('link')).toBeNull()
    await userEvent.click(pageError.getByRole('button', { name: 'Remove from Pack' }))
    expect(latestFilters().pack).toEqual(['Vault of Night'])
    expect(screen.getByRole('searchbox', { name: 'Search items' })).toHaveFocus()
    expect(fetchNextPageMock).not.toHaveBeenCalled()
  })

  it.each([
    { name: 'a rejected sort', responseErrorText: rejectedSort.error },
    { name: 'an unknown parameter', responseErrorText: rejectedItemParameter.error },
  ])('offers only Retry, Reset sort and a bug report for $name', async ({ responseErrorText }) => {
    const view = render(
      <StrictMode>
        <ItemPickerHarness />
      </StrictMode>,
    )
    await userEvent.click(screen.getByRole('columnheader', { name: 'Name' }))
    await userEvent.click(screen.getByRole('button', { name: 'Bonuses' }))
    await userEvent.click(screen.getByRole('button', { name: 'All' }))
    await userEvent.click(
      within(screen.getByRole('option', { name: /Charisma.*Stat/ })).getByText(
        matchingFacts('Stat', 'Any type'),
      ),
    )
    await userEvent.click(screen.getByRole('option', { name: /Charisma \(Insightful\)/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Bonuses' }))
    pageState = {
      ...pageState,
      error: new ApiError(API_HTTP_ERROR, 400, responseErrorText, { responseErrorText }),
    }
    view.rerender(
      <StrictMode>
        <ItemPickerHarness />
      </StrictMode>,
    )
    expect(screen.getByText('Something went wrong on our side.')).toBeInTheDocument()
    expect(
      screen.getByText("This isn't something you can fix. Please report it so we can."),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Report a bug' })).toBeInTheDocument()
    expect(
      within(document.querySelector<HTMLElement>('.resources-list-error')!)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Retry', 'Reset sort'])
    expect(screen.queryByRole('button', { name: 'Reset Bonuses filter' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Remove from/ })).toBeNull()
  })
})
