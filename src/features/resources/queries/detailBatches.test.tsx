import { afterEach, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { apiFixture } from '../../../test/apiFixture'
import * as queries from './useItems'
import adversion from './fixtures/item-adversion.json'
import blightInferno from './fixtures/item-blight-inferno.json'
import barbettesBracers from './fixtures/item-barbettes-bracers.json'
import stolenNecklace from './fixtures/item-stolen-necklace-level-25.json'
import adherentOfTheMists from './fixtures/set-adherent-of-the-mists-set-heroic.json'
import captainsSet from './fixtures/set-captains-set.json'
import devilsHandiwork from './fixtures/set-the-devils-handiwork.json'
import strength from './fixtures/effect-strength.json'
import type { Slug } from '../../../lib/api'

afterEach(() => vi.restoreAllMocks())

const items = [adversion, blightInferno, barbettesBracers, stolenNecklace].map(apiFixture)
const sets = [adherentOfTheMists, captainsSet, devilsHandiwork].map(apiFixture)
const itemSlugs = items.map((item) => item.slug)

function pageOf(rowsKey: string, rows: readonly { slug: string }[], url: URL): Response {
  const requested = url.searchParams.getAll('slug')
  const listed = rows.filter((row) => requested.includes(row.slug))
  return new Response(
    JSON.stringify({ total: listed.length, limit: 50, offset: 0, [rowsKey]: listed }),
  )
}

function recordedApi(): URL[] {
  const requests: URL[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    requests.push(url)
    if (url.pathname === '/v1/items') return pageOf('items', items, url)
    if (url.pathname === '/v1/sets') return pageOf('sets', sets, url)
    if (url.pathname === '/v1/effects') return pageOf('effects', [apiFixture(strength)], url)
    const detail = [...items, ...sets].find((record) => url.pathname.endsWith(`/${record.slug}`))
    return detail
      ? new Response(JSON.stringify(detail))
      : new Response('{"error":"not found"}', { status: 404 })
  })
  return requests
}

it('fetches a hovered item and its uncached neighbours in one request, then all their sets in one more', async () => {
  const requests = recordedApi()
  const client = new QueryClient()

  await queries.prefetchItemCard(client, itemSlugs[0], itemSlugs)

  expect(requests.map((url) => url.pathname)).toEqual(['/v1/items', '/v1/sets'])
  expect(requests[0].searchParams.getAll('slug')).toEqual(itemSlugs)
  expect(requests[0].searchParams.get('view')).toBe('full')
  expect(new Set(requests[1].searchParams.getAll('slug'))).toEqual(
    new Set(sets.map((set) => set.slug)),
  )
  expect(requests[1].searchParams.get('view')).toBe('full')
  for (const slug of itemSlugs) expect(queries.isItemCardReady(client, slug)).toBe(true)
  client.clear()
})

it('sends nothing when a neighbour the batch already seeded is hovered', async () => {
  const requests = recordedApi()
  const client = new QueryClient()

  await queries.prefetchItemCard(client, itemSlugs[0], itemSlugs)
  await queries.prefetchItemCard(client, itemSlugs[2], itemSlugs)

  expect(requests).toHaveLength(2)
  client.clear()
})

it('asks only for the neighbours that are neither cached nor already being fetched', async () => {
  const requests = recordedApi()
  const client = new QueryClient()

  await Promise.all([
    queries.prefetchItemCard(client, itemSlugs[0], itemSlugs.slice(0, 2)),
    queries.prefetchItemCard(client, itemSlugs[1], itemSlugs),
  ])

  const itemRequests = requests.filter((url) => url.pathname === '/v1/items')
  expect(itemRequests.map((url) => url.searchParams.getAll('slug'))).toEqual([
    itemSlugs.slice(0, 2),
    itemSlugs.slice(2),
  ])
  client.clear()
})

it('falls back to the detail request when the batch does not return the hovered slug', async () => {
  const requests = recordedApi()
  const client = new QueryClient()
  const renamedSlug = 'adversion-old-name' as Slug
  vi.mocked(globalThis.fetch).mockImplementationOnce(async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    requests.push(url)
    return new Response(JSON.stringify({ total: 0, limit: 50, offset: 0, items: [] }))
  })

  vi.mocked(globalThis.fetch).mockImplementationOnce(async (input) => {
    requests.push(new URL(input instanceof Request ? input.url : String(input)))
    return new Response(JSON.stringify(apiFixture(stolenNecklace)))
  })

  await queries.prefetchItemCard(client, renamedSlug, [])

  expect(requests.map((url) => url.pathname)).toEqual(['/v1/items', `/v1/items/${renamedSlug}`])
  client.clear()
})

it('fetches a hovered bonus and its neighbours in one effects request without their carriers', async () => {
  const requests = recordedApi()
  const client = new QueryClient()
  const strengthSlug = apiFixture(strength).slug
  const missingSlug = 'no-such-effect' as Slug

  await queries.prefetchEffect(client, strengthSlug, [strengthSlug, missingSlug])

  expect(requests.map((url) => url.pathname)).toEqual(['/v1/effects'])
  expect(requests[0].searchParams.getAll('slug')).toEqual([strengthSlug, missingSlug])
  expect(requests[0].searchParams.get('view')).toBe('full')
  expect(requests[0].searchParams.get('items_limit')).toBe('0')
  expect(requests[0].searchParams.get('augments_limit')).toBe('0')
  expect(requests[0].searchParams.get('set_tiers_limit')).toBe('0')
  expect(queries.isEffectReady(client, strengthSlug)).toBe(true)
  client.clear()
})
