import { afterEach, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import {
  API_RESPONSE_ERROR,
  slugFromPathSegment,
  type ApiItemDetail,
  type ApiSetDetail,
} from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import { capturedRejection } from '../../../test/capturedAnswer'
import { fetchItem, fetchItemBatch, fetchEffectDetail, fetchEffectBatch, toItem } from './items'
import { fetchSet, fetchSetBatch, toSetDetail } from './sets'
import {
  itemDetailQueryOptions,
  setDetailQueryOptions,
  effectDetailQueryOptions,
  prefetchItemCard,
  prefetchEffect,
  isItemCardReady,
} from './useItems'
import itemCapture from './fixtures/item-stolen-necklace-level-25.json'
import otherItemCapture from './fixtures/item-adversion.json'
import setCapture from './fixtures/set-adherent-of-the-mists-set-heroic.json'
import effectCapture from './fixtures/effect-strength.json'
import craftedItemCapture from './fixtures/item-flawless-shadow-dragonplate-armor.json'
import upgradableItemCapture from './fixtures/item-epic-blasting-chime.json'
import randomEffectItemCapture from './fixtures/item-prismatic-cloak-blue-level-26.json'

const MISSING_ITEM = 'src/lib/api/fixtures/missing-item.json'

afterEach(() => vi.restoreAllMocks())

const item = apiFixture(itemCapture) as ApiItemDetail
const effect = apiFixture({
  ...effectCapture,
  items: { ...effectCapture.items, limit: 0, items: [] },
  augments: { ...effectCapture.augments, limit: 0, augments: [] },
  set_tiers: { ...effectCapture.set_tiers, limit: 0, set_tiers: [] },
})

function detailPage(rowsKey: string, rows: unknown[]): Response {
  return new Response(JSON.stringify({ total: rows.length, limit: 50, offset: 0, [rowsKey]: rows }))
}

const upgradableItem = apiFixture(upgradableItemCapture) as ApiItemDetail
const randomEffectItem = apiFixture(randomEffectItemCapture) as ApiItemDetail

function itemBeforeRecipeReasons(current: ApiItemDetail): ApiItemDetail {
  const old = structuredClone(current)
  for (const slot of [...old.crafting_slots, ...old.random_effects])
    for (const option of slot.options) Reflect.deleteProperty(option, 'no_recipe_reasons')
  expect(old).not.toEqual(current)
  return old
}

it.each([
  {
    description: 'upgradable items cached before recipe reasons',
    kind: 'items',
    row: upgradableItem,
    fetchBatch: fetchItemBatch,
    fetchDetail: fetchItem,
    invalidRow: itemBeforeRecipeReasons(upgradableItem),
  },
  {
    description: 'random effect items cached before recipe reasons',
    kind: 'items',
    row: randomEffectItem,
    fetchBatch: fetchItemBatch,
    fetchDetail: fetchItem,
    invalidRow: itemBeforeRecipeReasons(randomEffectItem),
  },
  {
    description: 'crafted items',
    kind: 'items',
    row: apiFixture(craftedItemCapture) as ApiItemDetail,
    fetchBatch: fetchItemBatch,
    fetchDetail: fetchItem,
    invalidRow: { ...craftedItemCapture, effects: null },
  },
  {
    description: 'items',
    kind: 'items',
    row: item,
    fetchBatch: fetchItemBatch,
    fetchDetail: fetchItem,
    invalidRow: { ...item, effects: null },
  },
  {
    description: 'sets',
    kind: 'sets',
    row: apiFixture(setCapture),
    fetchBatch: fetchSetBatch,
    fetchDetail: fetchSet,
    invalidRow: { ...setCapture, tiers: null },
  },
  {
    description: 'effects',
    kind: 'effects',
    row: effect,
    fetchBatch: fetchEffectBatch,
    fetchDetail: fetchEffectDetail,
    invalidRow: { ...effect, bonuses: null },
  },
])(
  '$description reload an invalid answer once and map identically in single and batch fetches',
  async ({ kind, row, fetchBatch, fetchDetail, invalidRow }) => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify(invalidRow)))
      .mockResolvedValueOnce(new Response(JSON.stringify(row)))
      .mockResolvedValueOnce(detailPage(kind, [invalidRow]))
      .mockResolvedValueOnce(detailPage(kind, [row]))
      .mockResolvedValueOnce(new Response(JSON.stringify(row)))
      .mockResolvedValueOnce(detailPage(kind, [row]))
    const single = await fetchDetail(row.slug)
    expect(await fetchBatch([row.slug])).toEqual([single])
    expect(await fetchDetail(row.slug)).toEqual(single)
    expect(await fetchBatch([row.slug])).toEqual([single])
    expect(fetchMock.mock.calls.map(([, options]) => options?.cache === 'reload')).toEqual([
      false,
      true,
      false,
      true,
      false,
      false,
    ])
  },
)

it('names the field an item still lacks after the one reload', async () => {
  const old = itemBeforeRecipeReasons(upgradableItem)
  const fetchMock = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response(JSON.stringify(old)))
  await expect(fetchItem(old.slug)).rejects.toMatchObject({
    kind: API_RESPONSE_ERROR,
    message: `Invalid response for /v1/items/${old.slug}: crafting_slots[0].options[0].no_recipe_reasons`,
  })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  fetchMock.mockClear().mockImplementation(async () => detailPage('items', [old]))
  await expect(fetchItemBatch([old.slug])).rejects.toMatchObject({ kind: API_RESPONSE_ERROR })
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('puts the hovered slug first, skips cached slugs, deduplicates and caps the request at fifty', async () => {
  const client = new QueryClient()
  const cachedItem = toItem(apiFixture(otherItemCapture) as ApiItemDetail)
  client.setQueryData(itemDetailQueryOptions(cachedItem.slug).queryKey, cachedItem)
  const cachedSet = toSetDetail(apiFixture(setCapture) as ApiSetDetail)
  client.setQueryData(setDetailQueryOptions(cachedSet.slug).queryKey, cachedSet)
  const neighbours = Array.from({ length: 60 }, (_, index) =>
    slugFromPathSegment(`neighbour-${index}`)!,
  )
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(detailPage('items', [item]))
  await prefetchItemCard(client, item.slug, [
    cachedItem.slug,
    ...neighbours,
    item.slug,
    ...neighbours,
  ])
  expect(fetchMock).toHaveBeenCalledOnce()
  const request = new URL(String(fetchMock.mock.calls[0][0]))
  expect(request.searchParams.getAll('slug')).toEqual([item.slug, ...neighbours.slice(0, 49)])
  expect(request.searchParams.get('limit')).toBe('50')
  expect(client.getQueryData(itemDetailQueryOptions(item.slug).queryKey)).toEqual(toItem(item))
  client.clear()
})

it('shares an in-flight effect batch within a client but keeps clients independent', async () => {
  let release!: () => void
  const ready = new Promise<void>((resolve) => {
    release = resolve
  })
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    await ready
    return detailPage('effects', [effect])
  })
  const firstClient = new QueryClient()
  const secondClient = new QueryClient()
  const settled = vi.fn()
  const requests = [
    prefetchEffect(firstClient, effect.slug),
    prefetchEffect(firstClient, effect.slug).then(settled),
    prefetchEffect(secondClient, effect.slug),
  ]
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(settled).not.toHaveBeenCalled()
  release()
  await Promise.all(requests)
  expect(settled).toHaveBeenCalledWith(effect)
  expect(firstClient.getQueryData(effectDetailQueryOptions(effect.slug).queryKey)).toEqual(effect)
  firstClient.clear()
  secondClient.clear()
})

it('awaits an existing hovered effect batch without widening its window', async () => {
  const client = new QueryClient()
  let release!: () => void
  const ready = new Promise<void>((resolve) => {
    release = resolve
  })
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
    const url = new URL(String(request))
    if (!url.searchParams.getAll('slug').includes(effect.slug)) throw new TypeError('Offline')
    await ready
    return detailPage('effects', [effect])
  })
  const firstPrefetch = prefetchEffect(client, effect.slug)
  const secondPrefetch = prefetchEffect(client, effect.slug, [
    slugFromPathSegment('uncached-neighbour')!,
  ])
  const settled = vi.fn()
  void secondPrefetch.then(settled, settled)
  try {
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(settled).not.toHaveBeenCalled()
  } finally {
    release()
    await Promise.allSettled([firstPrefetch, secondPrefetch])
    client.clear()
  }
  await expect(secondPrefetch).resolves.toEqual(effect)
})

it.each(['success', 'error'] as const)(
  'falls back after a failed item batch without touching neighbours: %s',
  async (outcome) => {
    const client = new QueryClient()
    const neighbour = apiFixture(otherItemCapture)
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Batch offline'))
      .mockResolvedValueOnce(
        outcome === 'success'
          ? new Response(JSON.stringify(item))
          : capturedRejection(MISSING_ITEM),
      )
    const prefetchError = await prefetchItemCard(client, item.slug, [neighbour.slug]).then(
      () => null,
      (error: unknown) => error,
    )
    expect(client.getQueryState(itemDetailQueryOptions(neighbour.slug).queryKey)).toBeUndefined()
    expect(fetchMock.mock.calls.map(([request]) => new URL(String(request)).pathname)).toEqual([
      '/v1/items',
      `/v1/items/${item.slug}`,
    ])
    expect(client.getQueryState(itemDetailQueryOptions(item.slug).queryKey)?.status).toBe(outcome)
    if (outcome === 'success') expect(prefetchError).toBeNull()
    else expect(prefetchError).toMatchObject({ httpStatus: 404 })
    client.clear()
  },
)

it('leaves a failed batch neighbour untouched until that neighbour is hovered', async () => {
  const client = new QueryClient()
  const missing = slugFromPathSegment('missing-neighbour')!
  const fetchMock = vi
    .spyOn(globalThis, 'fetch')
    .mockRejectedValueOnce(new TypeError('Offline'))
    .mockResolvedValueOnce(new Response(JSON.stringify(effect)))
    .mockResolvedValueOnce(detailPage('effects', []))
    .mockResolvedValueOnce(capturedRejection(MISSING_ITEM))
  await expect(prefetchEffect(client, effect.slug, [missing])).resolves.toEqual(effect)
  expect(client.getQueryState(effectDetailQueryOptions(missing).queryKey)).toBeUndefined()
  await expect(prefetchEffect(client, effect.slug, [missing])).resolves.toEqual(effect)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(client.getQueryState(effectDetailQueryOptions(missing).queryKey)).toBeUndefined()
  await expect(prefetchEffect(client, missing)).rejects.toMatchObject({ httpStatus: 404 })
  expect(fetchMock.mock.calls.map(([request]) => new URL(String(request)).pathname)).toEqual([
    '/v1/effects',
    `/v1/effects/${effect.slug}`,
    '/v1/effects',
    `/v1/effects/${missing}`,
  ])
  expect(client.getQueryState(effectDetailQueryOptions(missing).queryKey)?.status).toBe('error')
  client.clear()
})

it('prefetches sets for a neighbour returned under its canonical slug', async () => {
  const client = new QueryClient()
  const neighbour = apiFixture(otherItemCapture)
  const fetchMock = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(detailPage('items', [item, neighbour]))
    .mockResolvedValueOnce(detailPage('sets', [apiFixture(setCapture)]))
  await prefetchItemCard(client, item.slug, [slugFromPathSegment('old-neighbour-name')!])
  expect(fetchMock.mock.calls.map(([request]) => new URL(String(request)).pathname)).toEqual([
    '/v1/items',
    '/v1/sets',
  ])
  expect(isItemCardReady(client, neighbour.slug)).toBe(true)
  client.clear()
})

it('splits more than fifty dependent sets into full pages without detail requests', async () => {
  const client = new QueryClient()
  const capturedSet = apiFixture(setCapture)
  const setSlugs = Array.from({ length: 51 }, (_, index) => slugFromPathSegment(`set-${index}`)!)
  client.setQueryData(itemDetailQueryOptions(item.slug).queryKey, {
    ...toItem(item),
    sets: setSlugs.map((slug) => ({ ...capturedSet, slug })),
  })
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (request) => {
    const url = new URL(String(request))
    return url.pathname === '/v1/sets'
      ? detailPage(
          'sets',
          url.searchParams.getAll('slug').map((slug) => ({ ...capturedSet, slug })),
        )
      : capturedRejection(MISSING_ITEM)
  })
  await prefetchItemCard(client, item.slug)
  expect(
    fetchMock.mock.calls.map(([request]) => new URL(String(request)).searchParams.getAll('slug')),
  ).toEqual([setSlugs.slice(0, 50), setSlugs.slice(50)])
  for (const slug of setSlugs)
    expect(client.getQueryState(setDetailQueryOptions(slug).queryKey)?.status).toBe('success')
  client.clear()
})
