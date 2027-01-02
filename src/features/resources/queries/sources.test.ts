import type { ApiVendorDetail, ApiCraftingSystemDetail } from '../../../lib/api'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_RESPONSE_ERROR, slugFromPathSegment } from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import adventurePackResponse from './fixtures/adventure-pack-magic-of-myth-drannor.json'
import questChainResponse from './fixtures/quest-chain-the-lost-seekers.json'
import sagaResponse from './fixtures/saga-the-haunting-of-saltmarsh.json'
import craftingSystemResponse from './fixtures/crafting-system-slave-lords-crafting.json'
import stoneOfChangeResponse from './fixtures/crafting-system-stone-of-change.json'
import stepsOblissResponse from './fixtures/vendor-steps-obliss.json'
import vendorResponse from '../../../test/fixtures/vendor-morten-edgewright.json'
import vecnaResponse from './fixtures/adventure-pack-vecna-unleashed.json'
import snowpeaksResponse from './fixtures/event-snowpeaks-festival.json'
import eventResponse from './fixtures/event-treasure-of-crystal-cove.json'
import {
  toAdventurePack,
  toQuestChain,
  toSaga,
  toCraftingSystem,
  toVendor,
  toEvent,
  fetchAdventurePack,
  fetchQuestChain,
  fetchSaga,
  fetchCraftingSystem,
  fetchVendor,
  fetchEvent,
} from './sources'

const adventurePack = apiFixture(adventurePackResponse)
const questChain = apiFixture(questChainResponse)
const saga = apiFixture(sagaResponse)
const craftingSystem = apiFixture(craftingSystemResponse)
const vendor = apiFixture(vendorResponse)
const event = apiFixture(eventResponse)
const definitionSources = [
  {
    response: apiFixture(stepsOblissResponse),
    map: (response: unknown) => toVendor(response as ApiVendorDetail),
  },
  {
    response: apiFixture(stoneOfChangeResponse),
    map: (response: unknown) => toCraftingSystem(response as ApiCraftingSystemDetail),
  },
]

afterEach(() => vi.restoreAllMocks())

describe('captured source detail responses', () => {
  const snowpeaks = apiFixture(snowpeaksResponse)
  const vecna = apiFixture(vecnaResponse)
  for (const { response, detail } of [
    { response: snowpeaks, detail: toEvent(snowpeaks) },
    { response: vecna, detail: toAdventurePack(vecna) },
  ]) {
    it(`maps every augment of ${response.name} in served order`, () => {
      expect(detail.augments).toEqual(
        response.augments.map((augment) => ({
          slug: augment.slug,
          name: augment.name,
          minimumLevel: augment.min_level,
          isRareLoot: augment.is_rare,
          chest: 'chest' in augment ? augment.chest : null,
          price: [],
        })),
      )
    })
  }
  it.each(['augments', 'item_count', 'augment_count'] as const)(
    'rejects missing event %s',
    (field) => {
      expect(() => toEvent({ ...snowpeaks, [field]: undefined })).toThrow(
        `/v1/events/${snowpeaks.slug}: ${field}`,
      )
    },
  )
  it('rejects missing pack and vendor augment lists', () => {
    expect(() => toAdventurePack(Object.assign({ ...vecna }, { augments: undefined }))).toThrow(
      `/v1/adventure-packs/${vecna.slug}: augments`,
    )
    expect(() => toVendor(Object.assign({ ...vendor }, { augments: undefined }))).toThrow(
      `/v1/vendors/${vendor.slug}: augments`,
    )
  })

  for (const { response, map } of definitionSources) {
    it(`maps every list and rule owned by ${response.name}`, () => {
      const source = map(response)
      expect(source.itemLists).toEqual(
        response.item_lists.map((list) => ({
          slug: list.slug,
          name: list.name,
          items: list.items.map(({ slug, name }) => ({ slug, name })),
        })),
      )
      expect(source.itemRules).toEqual(
        response.item_rules.map((rule) => ({
          slug: rule.slug,
          name: rule.name,
          requirement: rule.requirement,
          alternatives: rule.alternatives,
          itemCount: rule.item_count,
        })),
      )
    })

    it.each(['item_lists', 'item_rules'] as const)(
      `rejects missing %s on ${response.name}`,
      (field) => {
        expect(() => map({ ...response, [field]: undefined })).toThrow(
          `Invalid response for /v1/${response === definitionSources[0].response ? 'vendors' : 'crafting-systems'}/${response.slug}: ${field}`,
        )
      },
    )

    for (const collection of ['item_lists', 'item_rules'] as const) {
      const field = collection === 'item_lists' ? 'items' : 'alternatives'
      for (const [index, definition] of response[collection].entries()) {
        it(`rejects missing ${field} on ${definition.slug}`, () => {
          const invalid = structuredClone({ response, definition })
          Object.assign(invalid.definition, { [field]: undefined })
          expect(() => map(invalid.response)).toThrow(
            expect.objectContaining({
              kind: 'api-response',
              message: expect.stringContaining(`${collection}[${index}].${field}`),
            }),
          )
        })
      }
    }
  }

  it('reports a malformed source list with its path and field', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ...adventurePack, items: null })),
    )
    await expect(fetchAdventurePack(slugFromPathSegment('test-3')!)).rejects.toMatchObject({
      kind: 'api-response',
      message: expect.stringContaining('/v1/adventure-packs/test-3: items'),
    })
  })
  it('maps a pack and its yielded items', () => {
    const pack = toAdventurePack(adventurePack)
    expect(pack).toMatchObject({
      kind: 'adventurePack',
      name: 'Magic of Myth Drannor',
      isFreeToPlay: false,
    })
    expect(pack.items[0]).toMatchObject({
      slug: adventurePack.items[0].slug,
      name: 'Bastard Sword of the Fallen Age',
      slot: 'Main Hand',
      minimumLevel: 13,
      chest: 'any end chest',
      isRareLoot: false,
    })
    expect(pack.items).toHaveLength(adventurePack.items.length)
  })

  it('maps a quest chain with quests and rewards', () => {
    const chain = toQuestChain(questChain)
    expect(chain).toMatchObject({ kind: 'questChain', name: 'The Lost Seekers' })
    expect(chain.quests[0]).toEqual({
      slug: questChain.quests[0].slug,
      name: "The Kobold's Den: Clan Gnashtooth",
      level: 3,
    })
    expect(chain.items[0]).toMatchObject({
      slug: questChain.rewards[0].slug,
      name: "Acrobat's Ring",
      slot: 'Ring',
    })
    expect(chain.items).toHaveLength(questChain.rewards.length)
  })

  it('maps a saga with its pack, quests and rewards', () => {
    const mappedSaga = toSaga(saga)
    expect(mappedSaga).toMatchObject({
      kind: 'saga',
      name: 'The Haunting of Saltmarsh',
      pack: 'Sinister Secret of Saltmarsh',
    })
    expect(mappedSaga.quests[0]).toEqual({
      slug: saga.quests[0].slug,
      name: 'Back to Basics',
      level: 3,
    })
    expect(mappedSaga.items[0]).toMatchObject({
      slug: saga.rewards[0].slug,
      name: 'Black Pearl Ring',
      slot: 'Ring',
    })
    expect(mappedSaga.items).toHaveLength(saga.rewards.length)
  })

  it('maps crafting recipes and ingredient count', () => {
    const system = toCraftingSystem(craftingSystem as ApiCraftingSystemDetail)
    expect(system).toMatchObject({
      kind: 'craftingSystem',
      name: craftingSystem.name,
      ingredientCount: craftingSystem.ingredient_count,
    })
    expect(system.recipes[0]).toMatchObject({
      name: craftingSystem.recipes[0].option,
      outputs: craftingSystem.recipes[0].augments.map(({ slug, name }) => ({
        kind: 'augment',
        slug,
        name,
      })),
    })
    expect(system.recipes).toHaveLength(craftingSystem.recipes.length)
  })

  it('maps a vendor with location and items', () => {
    const mappedVendor = toVendor(vendor as ApiVendorDetail)
    expect(mappedVendor).toMatchObject({
      kind: 'vendor',
      name: 'Morten Edgewright',
      location: 'The Keep on the Borderlands',
    })
    expect(mappedVendor.items[0]).toMatchObject({
      slug: vendor.items[0].slug,
      name: 'Epic Ethereal Bastard Sword',
      slot: 'Main Hand',
      price: vendor.items[0].price.map(({ kind, slug, name, quantity }) => ({
        kind,
        slug,
        name,
        quantity,
      })),
    })
    expect(mappedVendor.items).toHaveLength(vendor.items.length)
  })

  it('maps an event and its items', () => {
    const mappedEvent = toEvent(event)
    expect(mappedEvent).toMatchObject({ kind: 'event', name: 'Treasure of Crystal Cove' })
    expect(mappedEvent.items[0]).toMatchObject({
      slug: event.items[0].slug,
      name: "Admiral's Tricorne",
      slot: 'Head',
    })
    expect(mappedEvent.items).toHaveLength(event.items.length)
  })
})

it.each([
  [
    fetchAdventurePack,
    `/v1/adventure-packs/${adventurePack.slug}`,
    adventurePack,
    adventurePack.slug,
  ],
  [fetchQuestChain, `/v1/quest-chains/${questChain.slug}`, questChain, questChain.slug],
  [fetchSaga, `/v1/sagas/${saga.slug}`, saga, saga.slug],
  [
    fetchCraftingSystem,
    `/v1/crafting-systems/${craftingSystem.slug}`,
    craftingSystem,
    craftingSystem.slug,
  ],
  [fetchVendor, `/v1/vendors/${vendor.slug}`, vendor, vendor.slug],
  [fetchEvent, `/v1/events/${event.slug}`, event, event.slug],
] as const)('fetches and maps %s by slug', async (fetchSource, path, response, slug) => {
  const fetchMock = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(response), { status: 200 }))
  const source = await fetchSource(slug)
  expect(new URL(String(fetchMock.mock.calls[0][0])).pathname).toBe(path)
  expect(source.slug).toBe(slug)
})

it('maps every captured vendor item price in source order', () => {
  const mappedVendor = toVendor(vendor as ApiVendorDetail)
  for (const capturedItem of vendor.items) {
    expect(mappedVendor.items.find((item) => item.slug === capturedItem.slug)?.price).toEqual(
      capturedItem.price.map(({ kind, slug, name, quantity }) => ({ kind, slug, name, quantity })),
    )
  }
})

describe('a crafting system cached before its recipes named the items they upgrade', () => {
  const current = apiFixture(craftingSystemResponse)
  const old = structuredClone(current)
  for (const recipe of old.recipes) Reflect.deleteProperty(recipe, 'upgrades_items')

  it('is reloaded once, and a current answer is not', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify(old)))
      .mockImplementation(async () => new Response(JSON.stringify(current)))
    const expected = toCraftingSystem(current as ApiCraftingSystemDetail)
    await expect(fetchCraftingSystem(current.slug)).resolves.toEqual(expected)
    await expect(fetchCraftingSystem(current.slug)).resolves.toEqual(expected)
    expect(fetchMock.mock.calls.map(([, options]) => options?.cache === 'reload')).toEqual([
      false,
      true,
      false,
    ])
  })

  it('fails naming the missing field when the reload still lacks it', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response(JSON.stringify(old)))
    await expect(fetchCraftingSystem(old.slug)).rejects.toMatchObject({
      kind: API_RESPONSE_ERROR,
      message: `Invalid response for /v1/crafting-systems/${old.slug}: recipes[0].upgrades_items`,
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
