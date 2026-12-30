import { readdirSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { slugFromPathSegment, type Slug } from '../../../lib/api'
import { isRecord } from '../../../lib/isRecord'
import { capturedAnswer, capturedRequest } from '../../../test/capturedAnswer'
import {
  fetchAugment,
  fetchEffectBatch,
  fetchEffectDetail,
  fetchItem,
  fetchItemBatch,
  fetchCraftingSystemVocabulary,
  fetchItemSummaries,
  fetchRaidQuests,
  fetchSocketTypes,
} from './items'
import { itemMatchReasons } from '../components/itemMatchReasons'
import packs from './fixtures/data-build-search-packs.json'
import systems from './fixtures/crafting-systems.json'
import vaults from './fixtures/options-vaults-blasting-chime.json'
import chime from './fixtures/item-epic-blasting-chime.json'
import chain from './fixtures/quest-chain-the-lost-seekers.json'
import saga from './fixtures/saga-the-haunting-of-saltmarsh.json'
import system from './fixtures/crafting-system-stone-of-change.json'
import vendor from './fixtures/vendor-steps-obliss.json'
import quest from './fixtures/quest-death-house.json'
import packPage from './fixtures/data-build-search-pack.json'
import { fetchQuest } from './quests'
import {
  fetchCraftingSystem,
  fetchQuestChain,
  fetchSaga,
  fetchVendor,
  fetchAdventurePack,
  fetchEvent,
} from './sources'
import { fetchSet, fetchSetBatch } from './sets'
import { fetchSocketChoices, socketChoiceAddress } from './socketChoices'
import item from './fixtures/item-adversion.json'
import effect from './fixtures/effect-charisma.json'
import socketPage from './fixtures/augment-slot-types-filter-families.json'

type Row = Record<string, unknown>
type Rewrite = (row: Row, collection: string) => boolean

function reference(name: unknown, slug: unknown = 'test-reference', id: unknown = 1): Row | null {
  return name === null ? null : { name, slug, id }
}

function namedField(field: string): (row: Row) => boolean {
  return (row) => {
    if (typeof row[field] !== 'string') return false
    row[field] = reference(row[field])
    return true
  }
}

function newFieldPath(path: string): string {
  if (/^\/(quests\/\d+\/pack|packs\/\d+|sources\/\d+\/recipes\/\d+\/system)$/.test(path))
    return path + '/name'
  return path.replace(
    /^\/(augment_sockets|crafting_slots|random_effects)\/(\d+)\/label$/,
    '/$1/$2/slot_type/name',
  )
}

const rewrites: Record<string, Rewrite> = {
  searchFields(row, collection) {
    if (collection !== 'search' || !Array.isArray(row.fields)) return false
    const fields = row.fields
    row.fields = fields.map(newFieldPath)
    return fields.some((field) => newFieldPath(field) !== field)
  },
  reasonPath(row, collection) {
    if (collection !== 'source' || row.kind !== 'field' || typeof row.path !== 'string')
      return false
    const old = row.path
    row.path = newFieldPath(old)
    return row.path !== old
  },
  effectLine(row) {
    if (!('effect_slug' in row && 'verbose_name' in row)) return false
    row.effect = reference(row.name, row.effect_slug, row.effect_id)
    delete row.effect_slug
    delete row.effect_id
    return true
  },
  carrier(row) {
    if (!('line' in row && 'effect' in row)) return false
    row.effect = reference(row.effect, row.effect_slug, row.effect_id)
    delete row.effect_slug
    delete row.effect_id
    return row.effect !== null
  },
  setTier(row) {
    if (!('set_name' in row && 'line' in row)) return false
    row.set = reference(row.set_name, row.set_slug, row.set_id)
    delete row.set_name
    delete row.set_slug
    delete row.set_id
    return true
  },
  itemPacks(row) {
    if (!('pack' in row && 'sets' in row && 'matched' in row)) return false
    row.packs = row.pack === null ? [] : [reference(row.pack)]
    delete row.pack
    return true
  },
  itemSets(row) {
    if (!('set' in row && 'matched' in row && Array.isArray(row.sets)) || 'set_name' in row)
      return false
    const sets = row.sets.map((name) => reference(name))
    delete row.set
    row.sets = sets
    return sets.length > 0
  },
  itemDetail(row) {
    if (!('set_name' in row && 'adventure_packs' in row)) return false
    delete row.set_name
    delete row.set
    row.packs = Array.isArray(row.adventure_packs)
      ? row.adventure_packs.map(({ name, slug, id }) => reference(name, slug, id))
      : []
    return true
  },
  pack: namedField('pack'),
  patron: namedField('patron'),
  system: namedField('system'),
  ingredient(row) {
    if (!('yields_ingredient' in row)) return false
    row.yields_ingredient = reference(
      row.yields_ingredient,
      row.yields_ingredient_slug,
      row.yields_ingredient_id,
    )
    delete row.yields_ingredient_id
    delete row.yields_ingredient_slug
    return row.yields_ingredient !== null
  },
  itemSlot(row) {
    if (!('slot_type_slug' in row && 'sort_order' in row)) return false
    row.slot_type = reference(row.label, row.slot_type_slug)
    delete row.label
    delete row.slot_type_slug
    return true
  },
  slotOptions(row) {
    if (!('options' in row && 'option_set_slug' in row)) return false
    row.option_set = row.option_set_slug === null ? null : reference('Options', row.option_set_slug)
    delete row.option_set_slug
    return row.option_set !== null
  },
  socket(row) {
    if (!('slot_type_id' in row)) return false
    row.id = row.slot_type_id
    row.name = row.label
    row.slug = row.slot_type_slug
    delete row.slot_type_id
    delete row.slot_type_slug
    delete row.label
    return true
  },
  socketType(row, collection) {
    if (collection !== 'augment_slot_types') return false
    row.name = row.label
    delete row.label
    return true
  },
  augmentSlots(row) {
    if (!Array.isArray(row.slots)) return false
    const slots = row.slots.map((label) => reference(label))
    row.slots = slots
    return slots.length > 0
  },
  optionSet(row) {
    if (!('position' in row && isRecord(row.option_set))) return false
    row.option_set.id = 1
    return true
  },
  optionSlot(row) {
    return 'position' in row && namedField('slot')(row)
  },
  recipeSlot(row) {
    return 'grants_slot' in row && namedField('slot')(row)
  },
  grantsSlot: namedField('grants_slot'),
  clickie(row, collection) {
    if (collection !== 'clickies') return false
    row.kind = row.clickie_slug ? 'clickie' : 'spell'
    row.slug = row.clickie_slug ?? row.spell_slug
    row.id = row.clickie_id ?? row.spell_id
    delete row.clickie_slug
    delete row.clickie_id
    delete row.spell_slug
    delete row.spell_id
    return true
  },
  stat(row, collection) {
    if (collection !== 'bonuses' || !('stat' in row)) return false
    row.stat = reference(row.stat)
    return true
  },
  target(row, collection) {
    if (collection !== 'bonuses' || !('target' in row)) return false
    row.target = reference(row.target)
    return true
  },
}

const exercised = new Set<string>()
function rewrite(value: unknown, collection = ''): void {
  if (Array.isArray(value)) {
    for (const entry of value) rewrite(entry, collection)
  } else if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) rewrite(child, key)
    for (const [name, apply] of Object.entries(rewrites))
      if (apply(value, collection)) exercised.add(name)
  }
}

function serve(answer: unknown): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(answer)),
  )
}

afterEach(() => vi.unstubAllGlobals())

function parity(title: string, answer: unknown, fetchAnswer: () => Promise<unknown>): void {
  const changed = structuredClone(answer)
  rewrite(changed)
  it(title, async () => {
    serve(answer)
    const original = await fetchAnswer()
    serve(changed)
    expect(await fetchAnswer()).toStrictEqual(original)
    expect(fetch).toHaveBeenCalledOnce()
  })
}

const details: Record<string, (slug: Slug) => Promise<unknown>> = {
  'crafting-systems': fetchCraftingSystem,
  quests: fetchQuest,
  'quest-chains': fetchQuestChain,
  sagas: fetchSaga,
  vendors: fetchVendor,
  'adventure-packs': fetchAdventurePack,
  events: fetchEvent,
  items: fetchItem,
  effects: fetchEffectDetail,
  sets: fetchSet,
  augments: fetchAugment,
}

const directory = 'src/features/resources/queries/fixtures/'
for (const file of readdirSync(directory)) {
  const capture = directory + file
  const { pathname, searchParams } = new URL(
    capturedRequest(capture).path,
    'https://captured-api.invalid',
  )
  const [, , resource, slug, choices] = pathname.split('/')
  const answer: Row = JSON.parse(capturedAnswer(capture).body)
  const key = slug ? slugFromPathSegment(slug) : null
  const detail = details[resource]
  if (detail && key && !choices) {
    parity(file, answer, () => detail(key))
    const batch =
      resource === 'effects' ? fetchEffectBatch : resource === 'sets' ? fetchSetBatch : null
    if (batch)
      parity('batch ' + file, { [resource]: [answer], total: 1, offset: 0, limit: 50 }, () =>
        batch([key]),
      )
  } else if (resource === 'quests') {
    parity(file, answer, fetchRaidQuests)
  } else if (resource === 'crafting-systems' && !key) {
    parity(file, answer, fetchCraftingSystemVocabulary)
  } else if (resource === 'items' && searchParams.get('view') !== 'full') {
    parity(file, answer, () => fetchItemSummaries({}))
  } else if (resource === 'augment-slot-types') {
    parity(file, answer, fetchSocketTypes)
  } else if (resource === 'items' && searchParams.get('view') === 'full') {
    parity(file, answer, () =>
      fetchItemBatch(searchParams.getAll('slug').map((value) => slugFromPathSegment(value)!)),
    )
  } else if (resource === 'augments' || choices === 'augments') {
    const rows = answer.augments
    if (!Array.isArray(rows)) throw new Error(file)
    const slotLabel = searchParams.get('slot') ?? rows[0].slots[0]
    parity(file, { ...answer, total: rows.length }, () =>
      fetchSocketChoices({ kind: 'augment', slotLabel, systemSlug: key }, ''),
    )
  } else if (choices === 'options' || resource === 'random-effects') {
    const optionSetSlug = slugFromPathSegment(searchParams.get('option_set')!)!
    const itemSlug = slugFromPathSegment(searchParams.get('item') ?? 'test-item')!
    const slotLabel = searchParams.get('slot') ?? ''
    parity(file, answer, () =>
      fetchSocketChoices(
        { kind: 'option', slotLabel, systemSlug: key, optionSetSlug, itemSlug },
        '',
      ),
    )
  }
}

it('exercises every rewrite', () => {
  expect(exercised).toEqual(new Set(Object.keys(rewrites)))
})

it('uses the effect identity without replacing the line name or requiring a new stat', async () => {
  const slug = slugFromPathSegment(item.slug)!
  const line = item.effects[0]
  serve(item)
  const original = await fetchItem(slug)
  serve({
    ...item,
    effects: [
      { ...line, effect_slug: undefined, effect: reference('Different', line.effect_slug) },
      ...item.effects.slice(1),
    ],
  })
  expect(await fetchItem(slug)).toStrictEqual(original)
})

it('projects only the carrier totals requested by the bonus card', async () => {
  const answer = structuredClone(effect)
  Object.assign(answer.items.items[0].lines[0], { effect: reference('Effect', 'bad/slug') })
  Object.assign(answer.items.items[0].line, { name: 1, verbose_name: 1 })
  Object.assign(answer.augments.augments[0], { effect: { name: 1 } })
  Object.assign(answer.set_tiers.set_tiers[0], { set_name: { name: 'Nested' } })
  const slug = slugFromPathSegment(effect.slug)!
  serve(answer)
  const detail = await fetchEffectDetail(slug)
  expect(detail.items).toEqual({ total: effect.items.total, limit: 0, offset: 0, items: [] })
  expect(detail.augments).toEqual({
    total: effect.augments.total,
    limit: 0,
    offset: 0,
    augments: [],
  })
  expect(detail.set_tiers).toEqual({
    total: effect.set_tiers.total,
    limit: 0,
    offset: 0,
    set_tiers: [],
  })
  serve({ effects: [answer], total: 1, limit: 50, offset: 0 })
  expect(await fetchEffectBatch([slug])).toStrictEqual([detail])
})

it('discards unused option labels and option set names', async () => {
  serve(chime)
  const detail = await fetchItem(slugFromPathSegment(chime.slug)!)
  const slot = detail.craftingSlots[0]
  const address = socketChoiceAddress(slot, detail.slug, slot.optionSetSlug)!
  serve(vaults)
  const choices = await fetchSocketChoices(address, '')
  const answer = structuredClone(vaults)
  Object.assign(answer.options[0], { slot: { name: 1 }, option_set: { slug: 'bad/slug' } })
  serve(answer)
  expect(await fetchSocketChoices(address, '')).toStrictEqual(choices)
})

it('discards unused system vocabulary packs', async () => {
  const answer = structuredClone(systems)
  Object.assign(answer.crafting_systems[0], { pack: { name: 1 } })
  serve(answer)
  expect(await fetchCraftingSystemVocabulary()).toStrictEqual(
    systems.crafting_systems.map(({ slug, name, item_count }) => ({ slug, name, item_count })),
  )
})

it('discards unused packs on source items', async () => {
  const answer = structuredClone(vendor)
  Object.assign(answer.items[0], { pack: { name: 1 } })
  serve(answer)
  expect((await fetchVendor(slugFromPathSegment(vendor.slug)!)).items[0]).not.toHaveProperty('pack')
})

it('reads only the slug of effect and option set references', async () => {
  const answer = structuredClone(chime)
  const slot = answer.crafting_slots[0]
  Object.assign(slot, { option_set: { slug: slot.option_set_slug } })
  const line = answer.effects[0]
  Object.assign(line, { effect: { slug: line.effect_slug } })
  const slug = slugFromPathSegment(chime.slug)!
  serve(chime)
  const original = await fetchItem(slug)
  serve(answer)
  expect(await fetchItem(slug)).toStrictEqual(original)
})

it('accepts opaque slot type strings in both forms', async () => {
  const answer = structuredClone(chime)
  const slot = answer.crafting_slots[0]
  slot.slot_type_slug = 'bad/slug'
  const slug = slugFromPathSegment(chime.slug)!
  serve(answer)
  const detail = await fetchItem(slug)
  expect(detail.craftingSlots[0].label).toBe(slot.label)
  rewrite(answer)
  serve(answer)
  expect(await fetchItem(slug)).toStrictEqual(detail)
})

it('rejects malformed socket vocabulary slugs with either label key', async () => {
  const { label, ...facts } = socketPage.augment_slot_types[0]
  for (const field of [{ label }, { name: label }]) {
    serve({ ...socketPage, augment_slot_types: [{ ...facts, ...field, slug: 'bad/slug' }] })
    await expect(fetchSocketTypes()).rejects.toThrow(
      '/v1/augment-slot-types: augment_slot_types[0].slug',
    )
  }
})

it('names the invalid stat in a batch', async () => {
  const answer = structuredClone(item)
  Object.assign(answer.effects[0].bonuses[0], { stat: { name: 1 } })
  serve({ items: [answer], total: 1, limit: 50, offset: 0 })
  await expect(fetchItemBatch([slugFromPathSegment(item.slug)!])).rejects.toThrow(
    '/v1/items: items[0].effects[0].bonuses[0].stat.name',
  )
})

it.each([
  [{ slot_type: { slug: 'test' } }, 'slot_type.name'],
  [{ option_set: { name: 'test', slug: 'bad/slug' } }, 'option_set.slug'],
  [{ option_set: 42 }, 'option_set'],
] as const)('rejects a malformed slot reference %j', async (fields, field) => {
  const answer = structuredClone(chime)
  Object.assign(answer.crafting_slots[0], fields)
  serve(answer)
  await expect(fetchItem(slugFromPathSegment(chime.slug)!)).rejects.toThrow(
    `/v1/items/${chime.slug}: crafting_slots[0].${field}`,
  )
})

it('uses only the first served pack and keeps the old sets independent', async () => {
  const first = packPage.items[0]
  serve({
    ...packPage,
    items: [{ ...first, pack: undefined, packs: [reference(first.pack), reference('Second')] }],
  })
  expect((await fetchItemSummaries({})).items[0].pack).toBe(first.pack)
})

it.each([
  [{}, 'pack'],
  [{ packs: null }, 'packs'],
  [{ packs: [reference('First'), { name: 2 }] }, 'packs[1].name'],
  [{ pack: 1 }, 'pack'],
] as const)('rejects malformed item packs %j', async (fields, field) => {
  serve({ ...packPage, items: [{ ...packPage.items[0], pack: undefined, ...fields }] })
  await expect(fetchItemSummaries({})).rejects.toThrow(`/v1/items: items[0].${field}`)
})

it.each([
  ['quest', quest, fetchQuest, 'patron'],
  ['quest chain', chain, fetchQuestChain, 'pack'],
  ['saga', saga, fetchSaga, 'pack'],
  ['crafting system', system, fetchCraftingSystem, 'pack'],
  ['vendor', vendor, fetchVendor, 'pack'],
] as const)(
  'reads a missing optional name on a %s as null',
  async (_, capture, fetchDetail, field) => {
    const answer = structuredClone(capture)
    Reflect.deleteProperty(answer, field)
    serve(answer)
    expect(await fetchDetail(slugFromPathSegment(capture.slug)!)).toHaveProperty(field, null)
    expect(fetch).toHaveBeenCalledOnce()
  },
)

it('reads a missing optional patron on an item loot quest as null', async () => {
  const answer = structuredClone(item)
  Reflect.deleteProperty(answer.quests[0], 'patron')
  serve(answer)
  expect((await fetchItem(slugFromPathSegment(item.slug)!)).quests[0].patron).toBeNull()
  expect(fetch).toHaveBeenCalledOnce()
})

it('reads the patron independently of the pack', async () => {
  serve({ ...quest, patron: reference(quest.patron) })
  expect(await fetchQuest(slugFromPathSegment(quest.slug)!)).toMatchObject({
    pack: quest.pack,
    patron: quest.patron,
  })
})

it('reports the index of a malformed loot quest', async () => {
  const answer = structuredClone(item)
  Object.assign(answer.quests[0], { pack: { name: 1 } })
  serve(answer)
  await expect(fetchItem(slugFromPathSegment(item.slug)!)).rejects.toThrow(
    `/v1/items/${item.slug}: quests[0].pack.name`,
  )
})

it.each([
  ['/quests/0/pack/name', '/quests/0/pack'],
  ['/packs/10/name', '/packs/10'],
  ['/sources/2/recipes/12/system/name', '/sources/2/recipes/12/system'],
  ['/augment_sockets/3/slot_type/name', '/augment_sockets/3/label'],
  ['/crafting_slots/4/slot_type/name', '/crafting_slots/4/label'],
  ['/random_effects/5/slot_type/name', '/random_effects/5/label'],
])('keeps the search field and reason key for %s', async (path, original) => {
  const answer = structuredClone(packs)
  const { matched } = answer.items[0]
  const unchanged = [
    '/crafting_slots/0/name',
    '/crafting_slots/0/crafting_system/name',
    '/sources/1/name',
    '/sources/1/recipes/0/cost/2/name',
    '/packs/1',
    '/packs/x/name',
    '/other/1/slot_type/name',
  ]
  matched.search.fields = [path, ...unchanged]
  const [reason] = matched.reasons
  matched.reasons = matched.search.fields.map((field) => ({
    ...reason,
    source: { ...reason.source, path: field },
  }))
  serve(answer)
  const [summary] = (await fetchItemSummaries({})).items
  const expected = [original, ...unchanged]
  expect(summary.matched?.search?.fields).toEqual(expected)
  expect(
    itemMatchReasons(summary, ['name', 'slot', 'pack']).map(({ key, text }) => ({ key, text })),
  ).toEqual(expected.map((key) => ({ key, text: reason.text })))
})
