import { readdirSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { slugFromPathSegment, type ApiItemClickie, type Slug } from '../../../lib/api'
import { legacyApiAnswer } from '../../../test/legacyApiAnswer'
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
import riposte from './fixtures/effect-riposte.json'
import effect from './fixtures/effect-charisma.json'
import socketPage from './fixtures/augment-slot-types-filter-families.json'

type Row = Record<string, unknown>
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

const effectFields = [
  'effects[].effect.slug',
  'effects[].bonuses[].stat.name',
  'effects[].bonuses[].stat.slug',
]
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
const carrierFields = [
  'effect.name',
  'line.effect.slug',
  'line.bonuses[].stat.name',
  'line.bonuses[].stat.slug',
]
const effectDetailFields = [
  'bonuses[].target.name',
  'bonuses[].target.slug',
  'set_tiers.set_tiers[].set.name',
  ...['items', 'augments', 'set_tiers'].flatMap((key) => {
    const fields =
      key === 'set_tiers'
        ? carrierFields
        : [...carrierFields, 'bonuses[].stat.name', 'bonuses[].stat.slug']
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
    const slotLabel = searchParams.get('slot') ?? rows[0].slots[0].name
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

function removeStatReferences(value: unknown): void {
  if (Array.isArray(value)) value.forEach(removeStatReferences)
  else if (isRecord(value)) {
    if ('statName' in value) value.statSlug = null
    if ('target_kind' in value) value.target_slug = null
    Object.values(value).forEach(removeStatReferences)
  }
}

for (const kind of new Set([...Object.keys(requiredPlaces), ...cases.keys()])) {
  it('reads both forms of ' + kind, async () => {
    const paths = new Set<string>()
    for (const { title, answer, fetchAnswer } of cases.get(kind) ?? []) {
      const legacy = legacyApiAnswer(answer)
      serve(answer)
      const original = await fetchAnswer()
      expect(fetch, title).toHaveBeenCalledOnce()
      removeStatReferences(original)
      serve(legacy)
      expect(await fetchAnswer(), title).toStrictEqual(original)
      expect(fetch, title).toHaveBeenCalledOnce()
      changedPaths(legacy, answer, paths)
    }
    expect(requiredPlaces[kind]?.filter((field) => !paths.has(field)) ?? [], kind).toEqual([])
  })
}

it('keeps the text and null identity of an unresolved clickie', async () => {
  const { name, icon, description } = verge.clickies[0]
  const unresolved = { name, icon, description, kind: null, slug: null } satisfies ApiItemClickie
  const answer = structuredClone(verge)
  Object.assign(answer.clickies[0], { ...unresolved, id: null })
  const slug = slugFromPathSegment(answer.slug)!
  serve(answer)
  const original = await fetchItem(slug)
  const legacy = legacyApiAnswer(answer)
  expect((legacy as Row).clickies).toStrictEqual([
    {
      name,
      icon,
      description,
      clickie_id: null,
      clickie_slug: null,
      spell_id: null,
      spell_slug: null,
    },
  ])
  serve(legacy)
  const mapped = await fetchItem(slug)
  removeStatReferences(original)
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
      {
        ...line,
        effect: { ...line.effect, name: 'Different' },
        bonuses: line.bonuses.map((bonus) => ({ ...bonus, stat: bonus.stat.name })),
      },
      ...item.effects.slice(1),
    ],
  })
  expect(original.effects[0].bonuses.map((bonus) => bonus.statSlug)).toEqual(
    line.bonuses.map((bonus) => bonus.stat.slug),
  )
  for (const bonus of original.effects[0].bonuses) bonus.statSlug = null
  expect(await fetchItem(slug)).toStrictEqual(original)
})

it('keeps the target slug only for references', async () => {
  const slug = slugFromPathSegment(riposte.slug)!
  serve(riposte)
  const detail = await fetchEffectDetail(slug)
  expect(detail.bonuses.map((bonus) => bonus.target_slug)).toEqual(
    riposte.bonuses.map((bonus) => bonus.target.slug),
  )
  serve(legacyApiAnswer(riposte))
  for (const bonus of detail.bonuses) bonus.target_slug = null
  expect(await fetchEffectDetail(slug)).toStrictEqual(detail)
})

it('names an invalid stat slug on an item', async () => {
  const answer = structuredClone(item)
  answer.effects[0].bonuses[0].stat.slug = 'bad/slug'
  serve(answer)
  await expect(fetchItem(slugFromPathSegment(item.slug)!)).rejects.toThrow(
    '/v1/items/' + item.slug + ': effects[0].bonuses[0].stat.slug',
  )
})

it('names an invalid target slug in an effect batch', async () => {
  const answer = structuredClone(riposte)
  answer.bonuses[0].target.slug = 'bad/slug'
  serve({ effects: [answer], total: 1, limit: 50, offset: 0 })
  await expect(fetchEffectBatch([slugFromPathSegment(riposte.slug)!])).rejects.toThrow(
    '/v1/effects: effects[0].bonuses[0].target.slug',
  )
})

it('projects only the carrier totals requested by the bonus card', async () => {
  const answer = structuredClone(effect)
  Object.assign(answer.items.items[0].lines[0], { effect: { name: 'Effect', slug: 'bad/slug' } })
  Object.assign(answer.items.items[0].line, { name: 1, verbose_name: 1 })
  Object.assign(answer.augments.augments[0], { effect: { name: 1 } })
  Object.assign(answer.set_tiers.set_tiers[0], { set: { name: 1 } })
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
  Object.assign(slot, { option_set: { slug: slot.option_set.slug } })
  const line = answer.effects[0]
  Object.assign(line, { effect: { slug: line.effect.slug } })
  const slug = slugFromPathSegment(chime.slug)!
  serve(chime)
  const original = await fetchItem(slug)
  serve(answer)
  expect(await fetchItem(slug)).toStrictEqual(original)
})

it('accepts opaque slot type strings in both forms', async () => {
  const answer = structuredClone(chime)
  const slot = answer.crafting_slots[0]
  slot.slot_type.slug = 'bad/slug'
  const slug = slugFromPathSegment(chime.slug)!
  serve(answer)
  const detail = await fetchItem(slug)
  expect(detail.craftingSlots[0].label).toBe(slot.slot_type.name)
  serve(legacyApiAnswer(answer))
  removeStatReferences(detail)
  expect(await fetchItem(slug)).toStrictEqual(detail)
})

it('rejects malformed socket vocabulary slugs with either label key', async () => {
  const { name, ...facts } = socketPage.augment_slot_types[0]
  for (const field of [{ label: name }, { name }]) {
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
  const sets = first.sets.map(({ name }) => name)
  serve({
    ...packPage,
    items: [{ ...first, set: sets[0], sets, packs: [first.packs[0], packs.items[0].packs[1]] }],
  })
  expect((await fetchItemSummaries({})).items[0].pack).toBe(first.packs[0].name)
})

it.each([
  [{}, 'pack'],
  [{ packs: null }, 'packs'],
  [{ packs: [packPage.items[0].packs[0], { name: 2 }] }, 'packs[1].name'],
  [{ pack: 1 }, 'pack'],
] as const)('rejects malformed item packs %j', async (fields, field) => {
  serve({ ...packPage, items: [{ ...packPage.items[0], packs: undefined, ...fields }] })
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
  serve({ ...quest, pack: quest.pack.name })
  expect(await fetchQuest(slugFromPathSegment(quest.slug)!)).toMatchObject({
    pack: quest.pack.name,
    patron: quest.patron.name,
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
