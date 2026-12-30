import { readdirSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { slugFromPathSegment, type ApiItemClickie, type Slug } from '../../../lib/api'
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
import verge from './fixtures/item-cacophonic-verge.json'
import necklace from './fixtures/item-stolen-necklace-level-25.json'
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
import strength from './fixtures/effect-strength.json'
import firstSet from './fixtures/set-alluring-elocution.json'
import secondSet from './fixtures/set-adherent-of-the-mists-set-heroic.json'
import effect from './fixtures/effect-charisma.json'
import socketPage from './fixtures/augment-slot-types-filter-families.json'

type Row = Record<string, unknown>
type Rewrite = (row: Row, collection: string) => void

function reference(name: unknown, slug: unknown = 'test-reference', id: unknown = 1): Row | null {
  return name === null ? null : { name, slug, id }
}

function namedField(field: string): Rewrite {
  return (row) => {
    if (typeof row[field] !== 'string') return
    row[field] = reference(row[field])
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
    if (collection !== 'search' || !Array.isArray(row.fields)) return
    row.fields = row.fields.map(newFieldPath)
  },
  reasonPath(row, collection) {
    if (collection !== 'source' || row.kind !== 'field' || typeof row.path !== 'string') return
    row.path = newFieldPath(row.path)
  },
  effectLine(row) {
    if (!('effect_slug' in row && 'verbose_name' in row)) return
    row.effect = reference(row.name, row.effect_slug, row.effect_id)
    delete row.effect_slug
    delete row.effect_id
  },
  carrier(row) {
    if (!('line' in row && 'effect' in row)) return
    row.effect = reference(row.effect, row.effect_slug, row.effect_id)
    delete row.effect_slug
    delete row.effect_id
  },
  setTier(row) {
    if (!('set_name' in row && 'line' in row)) return
    row.set = reference(row.set_name, row.set_slug, row.set_id)
    delete row.set_name
    delete row.set_slug
    delete row.set_id
  },
  itemPacks(row) {
    if (!('pack' in row && 'sets' in row && 'matched' in row)) return
    row.packs = row.pack === null ? [] : [reference(row.pack)]
    delete row.pack
  },
  itemSets(row) {
    if (!('set' in row && 'matched' in row && Array.isArray(row.sets)) || 'set_name' in row) return
    const sets = row.sets.map((name) => reference(name))
    delete row.set
    row.sets = sets
  },
  itemDetail(row) {
    if (!('set_name' in row && 'adventure_packs' in row)) return
    delete row.set_name
    delete row.set
    row.packs = Array.isArray(row.adventure_packs)
      ? row.adventure_packs.map(({ name, slug, id }) => reference(name, slug, id))
      : []
  },
  pack: namedField('pack'),
  patron: namedField('patron'),
  system: namedField('system'),
  ingredient(row) {
    if (!('yields_ingredient' in row)) return
    row.yields_ingredient = reference(
      row.yields_ingredient,
      row.yields_ingredient_slug,
      row.yields_ingredient_id,
    )
    delete row.yields_ingredient_id
    delete row.yields_ingredient_slug
  },
  itemSlot(row) {
    if (!('slot_type_slug' in row && 'sort_order' in row)) return
    row.slot_type = reference(row.label, row.slot_type_slug)
    delete row.label
    delete row.slot_type_slug
  },
  slotOptions(row) {
    if (!('options' in row && 'option_set_slug' in row)) return
    row.option_set = row.option_set_slug === null ? null : reference('Options', row.option_set_slug)
    delete row.option_set_slug
  },
  socket(row) {
    if (!('slot_type_id' in row)) return
    row.id = row.slot_type_id
    row.name = row.label
    row.slug = row.slot_type_slug
    delete row.slot_type_id
    delete row.slot_type_slug
    delete row.label
  },
  socketType(row, collection) {
    if (collection !== 'augment_slot_types') return
    row.name = row.label
    delete row.label
  },
  augmentSlots(row) {
    if (!Array.isArray(row.slots)) return
    const slots = row.slots.map((label) => reference(label))
    row.slots = slots
  },
  optionSet(row) {
    if (!('position' in row && isRecord(row.option_set))) return
    row.option_set.id = 1
  },
  slot(row, collection) {
    if ('position' in row || 'grants_slot' in row) namedField('slot')(row, collection)
  },
  grantsSlot: namedField('grants_slot'),
  clickie(row, collection) {
    if (collection !== 'clickies') return
    row.kind = row.clickie_slug ? 'clickie' : row.spell_slug ? 'spell' : null
    row.slug = row.clickie_slug ?? row.spell_slug
    row.id = row.clickie_id ?? row.spell_id
    delete row.clickie_slug
    delete row.clickie_id
    delete row.spell_slug
    delete row.spell_id
  },
  stat: namedField('stat'),
  target: namedField('target'),
}

function rewrite(value: unknown, collection = ''): void {
  if (Array.isArray(value)) {
    for (const entry of value) rewrite(entry, collection)
  } else if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) rewrite(child, key)
    for (const apply of Object.values(rewrites)) apply(value, collection)
  }
}

function serve(answer: unknown): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(answer)),
  )
}

afterEach(() => vi.unstubAllGlobals())

function changedPaths(before: unknown, after: unknown, paths: Set<string>, path = ''): void {
  if (Array.isArray(after)) {
    after.forEach((entry, index) =>
      changedPaths(Array.isArray(before) ? before[index] : undefined, entry, paths, path + '[]'),
    )
  } else if (isRecord(after)) {
    for (const [key, value] of Object.entries(after))
      changedPaths(
        isRecord(before) ? before[key] : undefined,
        value,
        paths,
        path ? path + '.' + key : key,
      )
  } else if (before !== after && (typeof after === 'string' || typeof after === 'number')) {
    paths.add(path)
  }
}

const effectFields = ['effects[].effect.slug', 'effects[].bonuses[].stat.name']
const questFields = ['quests[].pack.name', 'quests[].patron.name']
const optionFields = ['slot.name', 'option_set.id', ...effectFields]
const augmentFields = ['slots[].name', 'crafting[].system.name', ...effectFields]
const itemFields = [
  'packs[].name',
  'clickies[].kind',
  'sources[].recipes[].system.name',
  'augment_sockets[].slot_type.name',
  'crafting_slots[].slot_type.name',
  'crafting_slots[].option_set.slug',
  'crafting_slots[].options[].crafting[].system.name',
  'crafting_slots[].options[].grants_sockets[].name',
  'random_effects[].slot_type.name',
  'random_effects[].option_set.slug',
  ...questFields,
  ...effectFields,
  ...effectFields.map((field) => 'crafting_slots[].options[].' + field),
  ...effectFields.map((field) => 'random_effects[].options[].' + field),
]
const carrierFields = ['effect.name', 'line.effect.slug', 'line.bonuses[].stat.name']
const effectDetailFields = [
  'bonuses[].target.name',
  'set_tiers.set_tiers[].set.name',
  ...['items', 'augments', 'set_tiers'].flatMap((key) => {
    const fields = key === 'set_tiers' ? carrierFields : [...carrierFields, 'bonuses[].stat.name']
    return fields.flatMap((field) => [
      key + '.' + key + '[].' + field,
      key + '.' + key + '[].lines[].' + field,
    ])
  }),
]
const setFields = effectFields.map((field) => 'tiers[].' + field)

const requiredPlaces: Record<string, string[]> = {
  items: [
    'items[].packs[].name',
    'items[].sets[].name',
    'items[].matched.search.fields[]',
    'items[].matched.reasons[].source.path',
  ],
  'items/detail': itemFields,
  'items/full': itemFields.map((field) => 'items[].' + field),
  'effects/detail': effectDetailFields,
  'effects/full': effectDetailFields.map((field) => 'effects[].' + field),
  'sets/detail': setFields,
  'sets/full': setFields.map((field) => 'sets[].' + field),
  quests: questFields,
  'quests/detail': ['pack.name', 'patron.name'],
  'quest-chains/detail': ['pack.name'],
  'sagas/detail': ['pack.name'],
  'vendors/detail': ['pack.name'],
  'crafting-systems': ['crafting_systems[].pack.name'],
  'crafting-systems/detail': [
    'pack.name',
    'recipes[].yields_ingredient.name',
    'recipes[].slot.name',
    'recipes[].grants_slot.name',
    'recipes[].grants_sockets[].name',
    'recipe_groups[].socket.name',
    'unlocks[].pack.name',
    'unlocks[].patron.name',
  ],
  'augment-slot-types': ['augment_slot_types[].name'],
  'augments/detail': [...questFields, ...augmentFields],
  augments: [...augmentFields, 'grants_sockets[].name'].map((field) => 'augments[].' + field),
  'crafting-systems/augments': augmentFields.map((field) => 'augments[].' + field),
  'crafting-systems/options': [
    ...optionFields,
    'crafting[].system.name',
    'grants_sockets[].name',
  ].map((field) => 'options[].' + field),
  'random-effects': optionFields.map((field) => 'random_effects[].' + field),
}

const cases = new Map<
  string,
  Array<{ title: string; answer: unknown; fetchAnswer: () => Promise<unknown> }>
>()
function parity(
  kind: string,
  title: string,
  answer: unknown,
  fetchAnswer: () => Promise<unknown>,
): void {
  const group = cases.get(kind) ?? []
  group.push({ title, answer, fetchAnswer })
  cases.set(kind, group)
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

const batches: Record<string, (slugs: Slug[]) => Promise<unknown>> = {
  items: fetchItemBatch,
  effects: fetchEffectBatch,
  sets: fetchSetBatch,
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
  const kind = choices ? resource + '/' + choices : resource
  const detail = details[resource]
  if (detail && key && !choices) {
    parity(resource + '/detail', file, answer, () => detail(key))
    const batch = batches[resource]
    if (batch)
      parity(
        resource + '/full',
        file,
        { [resource]: [answer], total: 1, offset: 0, limit: 50 },
        () => batch([key]),
      )
  } else if (resource === 'quests') {
    parity(kind, file, answer, fetchRaidQuests)
  } else if (resource === 'crafting-systems' && !key) {
    parity(kind, file, answer, fetchCraftingSystemVocabulary)
  } else if (resource === 'items' && searchParams.get('view') !== 'full') {
    parity(kind, file, answer, () => fetchItemSummaries({}))
  } else if (resource === 'augment-slot-types') {
    parity(kind, file, answer, fetchSocketTypes)
  } else if (resource === 'items' && searchParams.get('view') === 'full') {
    parity(resource + '/full', file, answer, () =>
      fetchItemBatch(searchParams.getAll('slug').map((value) => slugFromPathSegment(value)!)),
    )
  } else if (resource === 'augments' || choices === 'augments') {
    const rows = answer.augments
    if (!Array.isArray(rows)) throw new Error(file)
    const slotLabel = searchParams.get('slot') ?? rows[0].slots[0]
    parity(kind, file, { ...answer, total: rows.length }, () =>
      fetchSocketChoices({ kind: 'augment', slotLabel, systemSlug: key }, ''),
    )
  } else if (choices === 'options' || resource === 'random-effects') {
    const optionSetSlug = slugFromPathSegment(searchParams.get('option_set')!)!
    const itemSlug = slugFromPathSegment(searchParams.get('item') ?? 'test-item')!
    const slotLabel = searchParams.get('slot') ?? ''
    parity(kind, file, answer, () =>
      fetchSocketChoices(
        { kind: 'option', slotLabel, systemSlug: key, optionSetSlug, itemSlug },
        '',
      ),
    )
  }
}

const [wheloon] = necklace.quest_chains
parity(
  'quest-chains/detail',
  wheloon.name,
  {
    slug: wheloon.slug,
    name: wheloon.name,
    pack: necklace.quests[0].pack,
    quests: [],
    rewards: [{ slug: necklace.slug, name: necklace.name, slot: necklace.slot }],
  },
  () => fetchQuestChain(slugFromPathSegment(wheloon.slug)!),
)

for (const kind of new Set([...Object.keys(requiredPlaces), ...cases.keys()])) {
  it('reads both forms of ' + kind, async () => {
    const paths = new Set<string>()
    for (const { title, answer, fetchAnswer } of cases.get(kind) ?? []) {
      const changed = structuredClone(answer)
      rewrite(changed)
      serve(answer)
      const original = await fetchAnswer()
      expect(fetch, title).toHaveBeenCalledOnce()
      serve(changed)
      expect(await fetchAnswer(), title).toStrictEqual(original)
      expect(fetch, title).toHaveBeenCalledOnce()
      changedPaths(answer, changed, paths)
    }
    expect(requiredPlaces[kind]?.filter((field) => !paths.has(field)) ?? [], kind).toEqual([])
  })
}

it('keeps the text and null identity of an unresolved clickie', async () => {
  const { name, icon, description } = verge.clickies[0]
  const unresolved = { name, icon, description, kind: null, slug: null } satisfies ApiItemClickie
  const answer = structuredClone(verge)
  Object.assign(answer.clickies[0], { spell_id: null, spell_slug: null })
  const slug = slugFromPathSegment(answer.slug)!
  serve(answer)
  const original = await fetchItem(slug)
  rewrite(answer)
  expect(answer.clickies).toStrictEqual([{ ...unresolved, id: null }])
  serve(answer)
  const mapped = await fetchItem(slug)
  expect(mapped).toStrictEqual(original)
  expect(mapped.clickies).toEqual([{ name, description }])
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

it('names the second item in a batch with a malformed quest pack', async () => {
  const answer = structuredClone(item)
  Object.assign(answer.quests[0], { pack: { name: 1 } })
  serve({ items: [chime, answer], total: 2, limit: 50, offset: 0 })
  await expect(
    fetchItemBatch([slugFromPathSegment(chime.slug)!, slugFromPathSegment(item.slug)!]),
  ).rejects.toThrow('/v1/items: items[1].quests[0].pack.name')
})

it('names the second effect in a batch with a malformed detail', async () => {
  serve({ effects: [strength, { ...effect, bonuses: null }], total: 2, limit: 50, offset: 0 })
  await expect(
    fetchEffectBatch([slugFromPathSegment(strength.slug)!, slugFromPathSegment(effect.slug)!]),
  ).rejects.toThrow('/v1/effects: effects[1]')
})

it('names the second set in a batch with malformed notes', async () => {
  serve({ sets: [firstSet, { ...secondSet, notes: null }], total: 2, limit: 50, offset: 0 })
  await expect(
    fetchSetBatch([slugFromPathSegment(firstSet.slug)!, slugFromPathSegment(secondSet.slug)!]),
  ).rejects.toThrow('/v1/sets: sets[1].notes')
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
