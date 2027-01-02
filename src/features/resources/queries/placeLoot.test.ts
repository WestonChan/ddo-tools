import { expect, expectTypeOf, it } from 'vitest'
import type { ApiEventDetail, ApiQuestDetail } from '../../../lib/api'
import { apiFixture } from '../../../test/apiFixture'
import relicResponse from './fixtures/quest-a-relic-of-a-sovereign-past.json'
import anniversaryResponse from './fixtures/event-anniversary-party.json'
import ruinsResponse from './fixtures/quest-ruins-of-myth-drannor.json'
import { sourceItems, sourceAugments } from './placeLoot'
import { toQuestDetail } from './quests'
import { toEvent } from './sources'

const relic = apiFixture(relicResponse) as ApiQuestDetail
const anniversary = apiFixture(anniversaryResponse) as ApiEventDetail
const ruins = apiFixture(ruinsResponse)
const smithOffer = relic.items.find((item) => item.vendor)!
const exchangeOffer = anniversary.items.find((item) => item.vendor)!

it('requires quest and event rows to pass through the vendor split', () => {
  type DirectItems = Parameters<typeof sourceItems>[0]
  type DirectAugments = Parameters<typeof sourceAugments>[0]
  expectTypeOf<ApiQuestDetail['items']>().not.toExtend<DirectItems>()
  expectTypeOf<ApiQuestDetail['augments']>().not.toExtend<DirectAugments>()
  expectTypeOf<ApiEventDetail['items']>().not.toExtend<DirectItems>()
  expectTypeOf<ApiEventDetail['augments']>().not.toExtend<DirectAugments>()
})

for (const { response, detail } of [
  { response: relic, detail: toQuestDetail(relic) },
  { response: anniversary, detail: toEvent(anniversary) },
]) {
  it(`keeps the given and sold items of ${response.name} in their served order`, () => {
    const sold = response.items.filter((item) => item.vendor)
    expect(sold.length).toBeGreaterThan(0)
    expect(detail.items.map((item) => item.slug)).toEqual(
      response.items.filter((item) => !item.vendor).map((item) => item.slug),
    )
    expect(detail.vendorOffers).toHaveLength(1)
    const [offers] = detail.vendorOffers
    expect(offers.vendor.slug).toBe(sold[0].vendor!.slug)
    expect(offers.items.map(({ slug, price }) => ({ slug, price }))).toEqual(
      sold.map(({ slug, price }) => ({
        slug,
        price: price.map(({ kind, name, slug, quantity }) => ({ kind, name, slug, quantity })),
      })),
    )
  })
}

it('keeps one drop and each vendor price for a shared item and augment in vendor name order', () => {
  const [item] = ruins.items
  const [augment] = ruins.augments
  const vendors = [exchangeOffer, smithOffer]
  const offers = vendors.map(({ vendor, price }) => ({
    vendor: vendor!,
    price,
    chest: null,
    loot_type: null,
  }))
  const detail = toQuestDetail({
    ...ruins,
    items: [
      item,
      ...offers.map((offer) => ({ ...item, ...offer })),
      { ...item, chest: 'other chest' },
    ],
    augments: [
      augment,
      ...offers.map((offer) => ({ ...augment, ...offer })),
      { ...augment, chest: 'other chest' },
    ],
  })
  expect(detail.items.map((row) => row.slug)).toEqual([item.slug])
  expect(detail.augments.map((row) => row.slug)).toEqual([augment.slug])
  expect(detail.vendorOffers.map((group) => group.vendor.slug)).toEqual([
    smithOffer.vendor!.slug,
    exchangeOffer.vendor!.slug,
  ])
  for (const group of detail.vendorOffers) {
    const offer = offers.find((row) => row.vendor.slug === group.vendor.slug)!
    const [{ kind, slug, name, quantity }] = offer.price
    const price = [{ kind, slug, name, quantity }]
    expect(group.items).toMatchObject([{ slug: item.slug, price }])
    expect(group.augments).toMatchObject([{ slug: augment.slug, price }])
  }
})

it('leaves no given rows when a quest only sells augments', () => {
  const [augment] = ruins.augments
  const detail = toQuestDetail({
    ...ruins,
    items: [],
    augments: [{ ...augment, vendor: smithOffer.vendor, price: smithOffer.price, loot_type: null }],
  })
  expect(detail.items).toEqual([])
  expect(detail.augments).toEqual([])
  expect(detail.vendorOffers).toMatchObject([{ items: [], augments: [{ slug: augment.slug }] }])
})
