import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor, cleanup, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { apiFixture } from '../../../test/apiFixture'
import type { ApiItemRow, ApiItemMatch, ApiMatchEvidence } from '../../../lib/api'
import { toItemSummary, fetchItemMatch, toItemMatch } from './items'
import {
  fetchItemPage,
  itemMatchParameters,
  EMPTY_ITEM_FILTERS,
  DEFAULT_ITEM_MATCH_SOURCES,
  ITEM_MATCH_SOURCES,
} from './itemList'
import { useItemMatch, useItemPage } from './useItems'
import diplomacy from './fixtures/data-build-search-diplomacy-notes.json'
import firstSearch from './fixtures/data-build-search-first.json'
import lateSearch from './fixtures/data-build-search-late.json'
import ring from './fixtures/data-build-search-ring.json'
import ringFull from './fixtures/data-build-search-ring-full.json'
import mixed from './fixtures/data-build-search-mixed.json'
import collective from './fixtures/items-match-collective-sight-crafting.json'
import noCrafting from './fixtures/items-match-collective-sight-no-crafting.json'
import setMatch from './fixtures/items-match-slavelords-set.json'
import strength from './fixtures/items-match-strength-page.json'
import setTier from './fixtures/items-match-adversion-set-tier.json'
import laterPage from './fixtures/items-match-strength-later-page.json'
import fullPage from './fixtures/items-match-strength-full-page.json'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('item match evidence', () => {
  it('reports repeated hidden names once in their original order', () => {
    const row = structuredClone(diplomacy.items[0])
    const names = row.matched.reasons[0].matching_names
    names.push(...names)
    expect(toItemSummary(apiFixture(row) as ApiItemRow).matched?.reasons[0].matchingNames).toEqual([
      'Diplomacy',
    ])
  })

  it('keeps the ranked reasons and exhaustive search evidence on both views', () => {
    expect(ring.items.length).toBeGreaterThan(0)
    for (const row of ring.items) {
      const { matched } = toItemSummary(apiFixture(row) as ApiItemRow)
      expect(matched?.reasons).toEqual(
        row.matched.reasons.map(({ matching_names, ...reason }) => ({
          ...reason,
          matchingNames: matching_names,
        })),
      )
      expect(matched?.search?.effectNames).toEqual(
        row.matched.search.effect_names.map(({ matching_names, ...effect }) => ({
          ...effect,
          matchingNames: matching_names,
        })),
      )
      const { words, fields, effects, crafting_slots } = row.matched.search
      expect(matched?.search).toMatchObject({
        words,
        fields,
        effects,
        craftingSlots: crafting_slots.map(
          ({ sort_order, first: { matching_names, ...choice }, ...slot }) => ({
            ...slot,
            first: { ...choice, matchingNames: matching_names },
            sortOrder: sort_order,
          }),
        ),
      })
      expect(matched).toEqual(
        toItemMatch(
          apiFixture(
            ringFull.items.find((full) => full.slug === row.slug)!.matched,
          ) as ApiItemMatch,
        ),
      )
    }
  })
  it('retries malformed evidence once on both the list and slug paths', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const row = apiFixture(mixed.items[0]) as ApiItemRow
    for (const corrupt of [
      (match: ApiItemMatch) => Reflect.deleteProperty(match, 'reasons'),
      (match: ApiItemMatch) => Reflect.deleteProperty(match, 'search'),
      (match: ApiItemMatch) => Reflect.deleteProperty(match, 'effect_names'),
      (match: ApiItemMatch) => Reflect.deleteProperty(match.reasons[0], 'matching_names'),
      (match: ApiItemMatch) => Reflect.set(match.effect_names[0], 'kind', 'unknown'),
      (match: ApiItemMatch) => Reflect.set(match.search!.effect_names[0], 'position', -1),
      (match: ApiItemMatch) =>
        Reflect.set(match.search!.crafting_slots[0].first, 'matching_names', [null]),
      (match: ApiItemMatch) => Reflect.set(match.search!.crafting_slots[0], 'words', []),
      (match: ApiItemMatch) => Reflect.set(match.reasons[0].source, 'kind', 'unknown'),
      (match: ApiItemMatch) =>
        Reflect.set(match.reasons.flatMap((reason) => reason.filters)[0], 'filter', 'unknown'),
      (match: ApiItemMatch) =>
        Reflect.set(match.search!.crafting_slots[0].first, 'kind', 'unknown'),
      (match: ApiItemMatch) => match.search!.effects.push(-1),
      (match: ApiItemMatch) => match.search!.effects.push(0.5),
    ]) {
      const broken = structuredClone(row)
      corrupt(broken.matched!)
      fetchSpy.mockImplementation(async () => Response.json({ ...mixed, items: [broken] }))
      for (const read of [
        () =>
          fetchItemPage(
            { ...EMPTY_ITEM_FILTERS, bonuses: ['Wisdom'] },
            'ring wisdom',
            DEFAULT_ITEM_MATCH_SOURCES,
          ),
        () => fetchItemMatch(row.slug, { q: 'ring wisdom', bonus: ['Wisdom'] }),
      ]) {
        fetchSpy.mockClear()
        await expect(read()).rejects.toThrow('Invalid')
        expect(fetchSpy).toHaveBeenCalledTimes(2)
        expect(fetchSpy.mock.calls[1][1]?.cache).toBe('reload')
      }
    }
  })
  it('maps the same evidence from summary and full-view rows by slug', () => {
    expect(fullPage.items.map((row) => row.slug)).toEqual(strength.items.map((row) => row.slug))
    for (const row of fullPage.items) {
      const summary = strength.items.find((summary) => summary.slug === row.slug)!
      expect(toItemMatch(apiFixture(row.matched) as ApiItemMatch)).toEqual(
        toItemSummary(apiFixture(summary) as ApiItemRow).matched,
      )
    }
  })
  it('rejects a partial match and an unknown choice kind as invalid responses', () => {
    const captured = (apiFixture(collective.items[0]) as ApiItemRow).matched!
    for (const key of [
      'effects',
      'sets',
      'set_tiers',
      'augment_sockets',
      'crafting_slots',
      'random_effects',
      'reasons',
      'search',
    ] as const) {
      const broken = { ...captured }
      Reflect.deleteProperty(broken, key)
      expect(() => toItemMatch(broken)).toThrow(`Invalid response for /v1/items: matched.${key}`)
    }
    const missingNames = structuredClone(captured)
    Reflect.deleteProperty(missingNames.crafting_slots[0].first, 'matching_names')
    expect(() => toItemMatch(missingNames)).toThrow(
      'matched.crafting_slots[0].first.matching_names',
    )
    const broken = structuredClone(captured)
    Reflect.set(broken.crafting_slots[0].first, 'kind', 'unknown')
    expect(() => toItemMatch(broken)).toThrow(
      'Invalid response for /v1/items: matched.crafting_slots[0].first.kind',
    )
  })
  it.each([collective, setMatch, strength, setTier])(
    'maps the evidence on every captured row',
    (page) => {
      for (const captured of page.items) {
        const row = toItemSummary(apiFixture(captured) as ApiItemRow)
        expect(row).toHaveProperty('matched.effects', captured.matched.effects)
        expect(row).toHaveProperty(
          'matched.sets',
          captured.matched.sets.map(({ slug, name }) => ({ slug, name })),
        )
        expect(row).toHaveProperty(
          'matched.setTiers',
          captured.matched.set_tiers.map((tier) => ({
            setSlug: tier.set_slug,
            tier: tier.tier,
            effects: tier.effects,
          })),
        )
        for (const [wireKey, siteKey] of [
          ['augment_sockets', 'augmentSockets'],
          ['crafting_slots', 'craftingSlots'],
          ['random_effects', 'randomEffects'],
        ] as const) {
          expect(row.matched?.[siteKey]).toEqual(
            captured.matched[wireKey].map((slot) => ({
              sortOrder: slot.sort_order,
              count: slot.count,
              first: expect.objectContaining({
                kind: slot.first.kind,
                name: slot.first.name,
                matchingNames: slot.first.matching_names,
                matched: {
                  effects: slot.first.matched.effects,
                  sets: slot.first.matched.sets.map(({ slug, name }) => ({ slug, name })),
                  setTiers: (slot.first.matched as ApiMatchEvidence).set_tiers.map((tier) => ({
                    setSlug: tier.set_slug,
                    tier: tier.tier,
                    effects: tier.effects,
                  })),
                },
              }),
            })),
          )
        }
      }
      expect(noCrafting.items).toEqual([])
    },
  )
})

const collectiveFilters = { ...EMPTY_ITEM_FILTERS, bonuses: ['Constitution'] }
const slug = apiFixture(collective.items[0]).slug

function queryWrapper(client: QueryClient) {
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
}

it('uses evidence written by the real page query, from any loaded page with the same match parameters', async () => {
  const fetchSpy = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response(JSON.stringify(collective)))
  const client = new QueryClient()
  const wrapper = queryWrapper(client)
  const page = renderHook(() => useItemPage(collectiveFilters, '', DEFAULT_ITEM_MATCH_SOURCES), {
    wrapper,
  })
  await waitFor(() => expect(page.result.current.isSuccess).toBe(true))
  const match = renderHook(
    () => useItemMatch(slug, itemMatchParameters(collectiveFilters, DEFAULT_ITEM_MATCH_SOURCES)),
    { wrapper },
  )
  await waitFor(() => expect(match.result.current.isSuccess).toBe(true))
  expect(match.result.current.data).toEqual(page.result.current.data!.pages[0].items[0].matched)
  expect(fetchSpy).toHaveBeenCalledTimes(1)
  client.clear()
})

it('finds a later loaded page and rejects evidence from a different filter setting', async () => {
  const sources = {
    includesCraftingOptions: false,
    includesColorAugments: true,
    includesRandomEffects: true,
    includesSetBonuses: true,
  }
  const filters = { ...EMPTY_ITEM_FILTERS, bonuses: ['Strength'] }
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
    const url = new URL(String(request))
    return new Response(
      JSON.stringify(
        url.searchParams.has('slug')
          ? noCrafting
          : url.searchParams.get('offset') === '200'
            ? laterPage
            : strength,
      ),
    )
  })
  const client = new QueryClient()
  const wrapper = queryWrapper(client)
  const page = renderHook(() => useItemPage(filters, '', sources), { wrapper })
  await waitFor(() => expect(page.result.current.data?.pages).toHaveLength(1))
  await act(async () => {
    const next = await page.result.current.fetchNextPage()
    expect(next.error).toBeNull()
  })
  await waitFor(() => expect(page.result.current.data?.pages).toHaveLength(2))
  const target = apiFixture(laterPage.items[0]) as ApiItemRow
  expect(strength.items.some((row) => row.slug === target.slug)).toBe(false)
  const match = renderHook(({ parameters }) => useItemMatch(target.slug, parameters), {
    wrapper,
    initialProps: { parameters: itemMatchParameters(filters, sources) },
  })
  await waitFor(() => expect(match.result.current.isSuccess).toBe(true))
  expect(match.result.current.data).toEqual(toItemSummary(target).matched)
  expect(fetchSpy).toHaveBeenCalledTimes(2)
  match.rerender({ parameters: itemMatchParameters(collectiveFilters, DEFAULT_ITEM_MATCH_SOURCES) })
  await waitFor(() => expect(match.result.current.data).toBeNull())
  expect(fetchSpy).toHaveBeenCalledTimes(3)
  client.clear()
})

it('keeps filter evidence when the active text excludes the open item', async () => {
  const queries: (string | null)[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const q = new URL(String(url)).searchParams.get('q')
    queries.push(q)
    return new Response(JSON.stringify(q ? noCrafting : collective))
  })
  const client = new QueryClient()
  const { result, rerender } = renderHook(
    (query) =>
      useItemMatch(slug, itemMatchParameters(collectiveFilters, DEFAULT_ITEM_MATCH_SOURCES, query)),
    { wrapper: queryWrapper(client), initialProps: 'unfindable' },
  )
  await waitFor(() => expect(result.current.isSuccess).toBe(true))
  const filter = toItemSummary(apiFixture(collective.items[0]) as ApiItemRow).matched
  expect(result.current.data).toEqual(filter)
  rerender('')
  await waitFor(() => expect(result.current.data).toEqual(filter))
  rerender('unfindable again')
  expect(result.current.data).toEqual(filter)
  await waitFor(() => expect(result.current.isFetching).toBe(false))
  expect(result.current.data).toEqual(filter)
  expect(queries).toEqual(['unfindable', null, 'unfindable again'])
  client.clear()
})

it('falls back for an absent item or different match parameters, clears old matches on changes, and makes no unfiltered request', async () => {
  const fetchSpy = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(
      async (url) =>
        new Response(
          JSON.stringify(String(url).includes('include_crafting=true') ? collective : noCrafting),
        ),
    )
  const client = new QueryClient()
  const wrapper = queryWrapper(client)
  const { result, rerender } = renderHook(({ parameters }) => useItemMatch(slug, parameters), {
    wrapper,
    initialProps: {
      parameters: itemMatchParameters(collectiveFilters, DEFAULT_ITEM_MATCH_SOURCES),
    },
  })
  await waitFor(() => expect(result.current.isSuccess).toBe(true))
  expect(result.current.data).toEqual(
    toItemSummary(apiFixture(collective.items[0]) as ApiItemRow).matched,
  )
  rerender({
    parameters: itemMatchParameters(collectiveFilters, {
      ...DEFAULT_ITEM_MATCH_SOURCES,
      includesCraftingOptions: false,
    }),
  })
  expect(result.current.data).toBeUndefined()
  await waitFor(() => expect(result.current.isSuccess).toBe(true))
  expect(result.current.data).toBeNull()
  rerender({ parameters: itemMatchParameters(EMPTY_ITEM_FILTERS, DEFAULT_ITEM_MATCH_SOURCES) })
  expect(result.current.data).toBeUndefined()
  expect(fetchSpy).toHaveBeenCalledTimes(2)
  client.clear()
})

it('uses later search pages only for the same query and drops stale evidence on clear', async () => {
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
    const params = new URL(String(request)).searchParams
    return Response.json(
      params.has('slug') ? noCrafting : params.get('offset') === '200' ? lateSearch : firstSearch,
    )
  })
  const client = new QueryClient()
  const wrapper = queryWrapper(client)
  const page = renderHook(
    () => useItemPage(EMPTY_ITEM_FILTERS, 'wisdom', DEFAULT_ITEM_MATCH_SOURCES),
    { wrapper },
  )
  await waitFor(() => expect(page.result.current.isSuccess).toBe(true))
  await act(async () => {
    await page.result.current.fetchNextPage()
  })
  const target = apiFixture(lateSearch.items[0]) as ApiItemRow
  const match = renderHook(
    (query: string) =>
      useItemMatch(
        target.slug,
        itemMatchParameters(EMPTY_ITEM_FILTERS, DEFAULT_ITEM_MATCH_SOURCES, query),
      ),
    { wrapper, initialProps: 'wisdom' },
  )
  await waitFor(() => expect(match.result.current.data).toEqual(toItemSummary(target).matched))
  expect(spy).toHaveBeenCalledTimes(2)
  match.rerender('ring wisdom')
  expect(match.result.current.data).toBeUndefined()
  await waitFor(() => expect(match.result.current.data).toBeNull())
  match.rerender('!!!')
  expect(match.result.current.data).toBeUndefined()
  match.rerender('')
  expect(match.result.current.data).toBeUndefined()
  expect(spy).toHaveBeenCalledTimes(3)
  client.clear()
})

it('sends identical match parameters through the real list and fallback writers for every source setting', async () => {
  const sourceKeys = Object.keys(ITEM_MATCH_SOURCES) as (keyof typeof ITEM_MATCH_SOURCES)[]
  const fetchSpy = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response(JSON.stringify(noCrafting)))
  for (const query of ['', '  ring wisdom  ', '!!'])
    for (const selected of [
      {},
      { bonuses: ['Constitution'] },
      { set: ['Legendary Slavelords Endurance'] },
      { bonuses: ['Constitution'], set: ['Legendary Slavelords Endurance'] },
    ]) {
      for (let combination = 0; combination < 2 ** sourceKeys.length; combination++) {
        const sources = Object.fromEntries(
          sourceKeys.map((key, index) => [key, Boolean(combination & (1 << index))]),
        ) as typeof DEFAULT_ITEM_MATCH_SOURCES
        const filters = {
          ...EMPTY_ITEM_FILTERS,
          ...selected,
          bonusMatch: 'all' as const,
          setMatch: 'all' as const,
          isRaidOnly: true,
        }
        const parameters = itemMatchParameters(filters, sources, query)
        await fetchItemPage(filters, query, sources)
        await fetchItemMatch(slug, parameters)
        const urls = fetchSpy.mock.calls.slice(-2).map(([url]) => new URL(String(url)).searchParams)
        for (const key of [
          'q',
          'bonus',
          'bonus_match',
          'set',
          'set_match',
          ...Object.values(ITEM_MATCH_SOURCES).map((source) => source.parameter),
        ])
          expect(urls[1].getAll(key), key).toEqual(urls[0].getAll(key))
        expect(urls[1].getAll('slug')).toEqual([slug])
        expect(urls[1].get('limit')).toBe('1')
        expect(
          [...urls[1].keys()].filter(
            (key) => ![...Object.keys(parameters), 'slug', 'limit'].includes(key),
          ),
        ).toEqual([])
      }
    }
})
