import { afterEach, expect, it, vi } from 'vitest'
import { apiFixture } from '../../../test/apiFixture'
import { capturedAnswer, capturedRequest } from '../../../test/capturedAnswer'
import {
  API_RESPONSE_ERROR,
  WHOLE_LIST_PAGE_LIMIT,
  type ApiAugment,
  type ApiItemDetail,
  type ApiOptionRow,
} from '../../../lib/api'
import { toAugmentSummary, toItem, toSlotOption } from './items'
import {
  fetchSocketChoices,
  socketChoiceAddress,
  socketChoiceRequest,
  socketMatchRequests,
} from './socketChoices'
import chime from './fixtures/item-epic-blasting-chime.json'
import dinosaur from './fixtures/item-dinosaur-bone-belt.json'
import wrath from './fixtures/item-legendary-stygian-wrath.json'
import titan from './fixtures/item-titan-control-matrix.json'
import prismatic from './fixtures/item-prismatic-cloak-blue-level-26.json'
import vaults from './fixtures/options-vaults-blasting-chime.json'
import sonic from './fixtures/options-vaults-blasting-chime-sonic.json'
import mirror from './fixtures/augments-dinosaur-mirror-claw.json'
import rolls from './fixtures/random-effects-prismatic-cloak.json'
import blue from './fixtures/augments-picker-blue.json'
import defense from './fixtures/augments-picker-blue-defense.json'
import purple from './fixtures/augments-picker-purple.json'
import strength from './fixtures/augments-picker-blue-strength.json'

afterEach(() => vi.restoreAllMocks())

it.each([
  ['blue', '', blue],
  ['blue', '   ', blue],
  ['blue', ' Defense ', defense],
  ['purple', '', purple],
] as const)('maps the complete %s augment choices with search %s', async (slot, query, capture) => {
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(capture)))
  const choices = await fetchSocketChoices(
    { kind: 'augment', slotLabel: slot, systemSlug: null },
    query,
  )
  expect(choices).toEqual(
    capture.augments.map((augment) => ({
      kind: 'augment',
      augment: toAugmentSummary(apiFixture(augment) as ApiAugment),
    })),
  )
  expect(fetch).toHaveBeenCalledOnce()
  const url = new URL(String(fetch.mock.calls[0][0]))
  expect(url.pathname).toBe('/v1/augments')
  expect([...url.searchParams]).toEqual([
    ['slot', slot],
    ...(query.trim()
      ? [['q', query.trim()]]
      : [
          ['sort', 'min_level'],
          ['sort', 'name'],
        ]),
    ['limit', String(WHOLE_LIST_PAGE_LIMIT)],
  ])
})

it('logs and rejects a truncated list instead of offering only the first page', async () => {
  const truncated = { ...blue, total: 3, augments: blue.augments.slice(0, 2) }
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(truncated)))
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  await expect(
    fetchSocketChoices({ kind: 'augment', slotLabel: 'blue', systemSlug: null }, ''),
  ).rejects.toMatchObject({ kind: API_RESPONSE_ERROR })
  expect(log).toHaveBeenCalledWith(expect.objectContaining({ kind: API_RESPONSE_ERROR }))
})

it.each([
  [chime, vaults, 'options'],
  [dinosaur, mirror, 'augments'],
  [prismatic, rolls, 'random_effects'],
] as const)('reads the complete list for $0.name', async (itemCapture, capture, collection) => {
  const item = toItem(apiFixture(itemCapture) as ApiItemDetail)
  const slot = [...item.craftingSlots, ...item.randomEffects][0]
  const address = socketChoiceAddress(slot, item.slug, slot.optionSetSlug)!
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(capture)))
  const choices = await fetchSocketChoices(address, '')
  const rows =
    collection === 'augments'
      ? mirror.augments
      : collection === 'options'
        ? vaults.options
        : rolls.random_effects
  expect(choices).toEqual(
    rows.map((row) =>
      collection === 'augments'
        ? { kind: 'augment', augment: toAugmentSummary(apiFixture(row) as ApiAugment) }
        : {
            kind: 'option',
            position: (apiFixture(row) as ApiOptionRow).position,
            option: toSlotOption(apiFixture(row) as ApiOptionRow, '/test', ''),
          },
    ),
  )
  const url = new URL(String(fetch.mock.calls[0][0]))
  expect(url.pathname).toBe(
    collection === 'random_effects'
      ? '/v1/random-effects'
      : `/v1/crafting-systems/${slot.craftingSystem!.slug}/${collection}`,
  )
  expect(url.searchParams.get('option_set')).toBe(slot.optionSetSlug)
  expect(url.searchParams.get('slot')).toBe(collection === 'random_effects' ? null : slot.label)
  expect(url.searchParams.get('item')).toBe(collection === 'augments' ? null : item.slug)
  expect(fetch).toHaveBeenCalledOnce()
})

it.each([wrath, titan])('lists for $name the same choices as its detail', async (itemCapture) => {
  const captures = [
    'options-nearly-finished-legendary-stygian-wrath.json',
    'options-nearly-finished-legendary-resplendant-fury-every-item.json',
    'options-nearly-finished-titan-control-matrix.json',
  ].map((file) => `src/features/resources/queries/fixtures/${file}`)
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const { pathname, search } = new URL(String(input))
    const file = captures.find((file) => capturedRequest(file).path === `${pathname}${search}`)
    if (!file) throw new Error(`No capture answers ${pathname}${search}`)
    return new Response(capturedAnswer(file).body)
  })
  const item = toItem(apiFixture(itemCapture) as ApiItemDetail)
  const slot = item.craftingSlots[0]
  const choices = await fetchSocketChoices(
    socketChoiceAddress(slot, item.slug, slot.optionSetSlug)!,
    '',
  )
  expect(choices).toHaveLength(slot.options.length)
  expect(choices).toEqual(
    expect.arrayContaining(
      slot.options.map((option, position) => ({ kind: 'option', position, option })),
    ),
  )
})

it('retains every choice and marks only the filtered route answers', async () => {
  const item = toItem(apiFixture(chime) as ApiItemDetail)
  const slot = item.craftingSlots[0]
  const address = socketChoiceAddress(slot, item.slug, slot.optionSetSlug)!
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input))
    return new Response(JSON.stringify(url.searchParams.has('bonus') ? sonic : vaults))
  })
  const choices = await fetchSocketChoices(address, '', {
    bonus: ['Sonic Spell Lore'],
    include_crafting: true,
  })
  expect(choices).toHaveLength(vaults.options.length)
  for (const choice of choices) {
    expect(choice.kind).toBe('option')
    if (choice.kind !== 'option') continue
    const captured = sonic.options.find((option) => option.position === choice.position)
    expect(choice.option.matched?.effects ?? []).toEqual(captured?.matched.effects ?? [])
  }
  expect(fetch).toHaveBeenCalledTimes(2)
  for (const [input] of fetch.mock.calls)
    expect(new URL(String(input)).searchParams.get('item')).toBe(chime.slug)
  expect(
    socketMatchRequests(address, { bonus: ['Sonic Spell Lore'], include_crafting: false }),
  ).toEqual([])
})

it('gates colour matches without losing any unfiltered augment choices', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(
    async (input) =>
      new Response(
        JSON.stringify(new URL(String(input)).searchParams.has('bonus') ? strength : blue),
      ),
  )
  const address = { kind: 'augment' as const, slotLabel: 'blue', systemSlug: null }
  const choices = await fetchSocketChoices(address, '', {
    bonus: ['Strength'],
    include_color_augments: true,
  })
  expect(choices).toHaveLength(blue.augments.length)
  for (const choice of choices) {
    if (choice.kind !== 'augment') throw new Error('Expected an augment')
    expect(choice.augment.matched?.effects ?? []).toEqual(
      strength.augments.find((augment) => augment.slug === choice.augment.slug)?.matched.effects ??
        [],
    )
  }
  expect(
    socketMatchRequests(address, { bonus: ['Strength'], include_color_augments: false }),
  ).toEqual([])
})

it('unions requests per selected bonus and set with the same address as the list', () => {
  const item = toItem(apiFixture(chime) as ApiItemDetail)
  const slot = item.craftingSlots[0]
  const address = socketChoiceAddress(slot, item.slug, slot.optionSetSlug)!
  const filters = {
    bonus: ['Strength', 'Constitution'],
    set: ['Ethereal'],
    include_crafting: true,
    include_set_bonuses: true,
  }
  const requests = socketMatchRequests(address, filters)
  expect(requests).toEqual([
    { bonus: ['Strength'], include_set_bonuses: true },
    { bonus: ['Constitution'], include_set_bonuses: true },
    { set: ['Ethereal'], include_set_bonuses: true },
  ])
  for (const request of requests)
    expect(socketChoiceRequest(address, '', request).path).toBe(socketChoiceRequest(address).path)
})

it.each(['position', 'option_set'] as const)(
  'rejects an option without its %s identity',
  async (key) => {
    const capture = structuredClone(vaults)
    Reflect.deleteProperty(capture.options[0], key)
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(capture)))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const item = toItem(apiFixture(chime) as ApiItemDetail)
    const slot = item.craftingSlots[0]
    await expect(
      fetchSocketChoices(socketChoiceAddress(slot, item.slug, slot.optionSetSlug)!, ''),
    ).rejects.toMatchObject({ kind: API_RESPONSE_ERROR })
  },
)
