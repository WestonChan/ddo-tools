import type { EffectVocabularyRow } from '../queries/items'
import type { QuestDetail } from '../queries/quests'
import type { ApiEffectDetail, ApiAugmentSlotType } from '../../../lib/api'
import { effectDetailQueryOptions, questDetailQueryOptions } from '../queries/useItems'
import type { QueryClient } from '@tanstack/react-query'
import {
  adventurePackNamesQueryOptions,
  craftingSystemVocabularyQueryOptions,
  effectVocabularyQueryOptions,
  equipmentSlotNamesQueryOptions,
  itemMaterialsQueryOptions,
  raidQuestsQueryOptions,
  setVocabularyQueryOptions,
  socketTypesQueryOptions,
  weaponAbilitiesQueryOptions,
} from '../queries/itemFilterVocabularies'
import { GALLERY_SETS, gallerySlug } from './galleryItems'

export const GALLERY_SOCKET_TYPES: ApiAugmentSlotType[] = [
  {
    slug: gallerySlug('upgrade-tier-2-vaults'),
    kind: 'crafting_slot',
    label: 'upgrade: tier 2 (vaults of the artificers)',
    family: 'upgrade',
    item_count: 112,
    crafting_system: {
      slug: gallerySlug('vaults-of-the-artificers'),
      name: 'Vaults of the Artificers',
    },
  },
  {
    slug: gallerySlug('red'),
    kind: 'augment_socket',
    label: 'red',
    family: 'standard',
    crafting_system: null,
    item_count: 15,
  },
  {
    slug: gallerySlug('blue'),
    kind: 'augment_socket',
    label: 'blue',
    family: 'standard',
    crafting_system: null,
    item_count: 9,
  },
  {
    slug: gallerySlug('dino'),
    kind: 'crafting_slot',
    label: 'isle of dread: fang (weapon)',
    family: 'dino',
    crafting_system: { slug: gallerySlug('dinosaur-bone'), name: 'Dinosaur Bone' },
    item_count: 8,
  },
  {
    slug: gallerySlug('lamordia'),
    kind: 'crafting_slot',
    label: 'lamordia: dolorous (weapon)',
    family: 'lamordia',
    crafting_system: { slug: gallerySlug('viktranium'), name: 'Viktranium Experiment Crafting' },
    item_count: 6,
  },
  {
    slug: gallerySlug('upgrade'),
    kind: 'crafting_slot',
    label: 'upgrade',
    family: 'upgrade',
    crafting_system: null,
    item_count: 2,
  },
  {
    slug: gallerySlug('upgrade-tier-2-toee'),
    kind: 'crafting_slot',
    label: 'upgrade: tier 2 (toee)',
    family: 'upgrade',
    crafting_system: null,
    item_count: 0,
  },
]

export const GALLERY_CRAFTING_SYSTEMS = [
  { slug: gallerySlug('thunder-forged'), name: 'Thunder-Forged', item_count: 12 },
  { slug: gallerySlug('dinosaur-bone'), name: 'Dinosaur Bone', item_count: 8 },
]

export const GALLERY_FILTER_EFFECTS: EffectVocabularyRow[] = [
  {
    slug: gallerySlug('strength'),
    name: 'Strength',
    kind: 'stat',
    matchedAlias: null,
    item_count: 12,
    augment_count: 1,
    set_count: 1,
    bonus_types: [{ name: 'Insightful', item_count: 3 }],
  },
  {
    slug: gallerySlug('dexterity'),
    name: 'Dexterity',
    kind: 'stat',
    matchedAlias: 'Nimbleness of the Practised Gallery Acrobat',
    item_count: 8,
    augment_count: 1,
    set_count: 0,
    bonus_types: [],
  },
  {
    slug: gallerySlug('hireling-physical-resistance-rating'),
    name: 'Hireling Physical Resistance Rating',
    kind: 'stat',
    matchedAlias: null,
    item_count: 4,
    augment_count: 0,
    set_count: 0,
    bonus_types: [{ name: 'Stacking', item_count: 4 }],
  },
  {
    slug: gallerySlug('vorpal'),
    name: 'Vorpal',
    kind: 'effect',
    matchedAlias: null,
    item_count: 6,
    augment_count: 0,
    set_count: 0,
    bonus_types: [],
  },
]

export function seedGalleryFilterVocabularies(queryClient: QueryClient): void {
  queryClient.setQueryData(equipmentSlotNamesQueryOptions().queryKey, ['Weapon', 'Ring', 'Trinket'])
  queryClient.setQueryData(adventurePackNamesQueryOptions().queryKey, ['Ravenloft', 'Sharn'])
  const raids: QuestDetail[] = [
    {
      slug: gallerySlug('raid'),
      name: 'A gallery raid',
      pack: 'Ravenloft',
      patron: null,
      level: null,
      epicLevel: null,
      isRaid: true,
      items: [],
      augments: [],
      vendorOffers: [],
    },
    {
      slug: gallerySlug('long-raid'),
      name: 'An exceptionally long gallery raid whose complete name needs more than one line',
      pack: 'Sharn',
      patron: null,
      level: null,
      epicLevel: null,
      isRaid: true,
      items: [],
      augments: [],
      vendorOffers: [],
    },
  ]
  queryClient.setQueryData(
    raidQuestsQueryOptions().queryKey,
    raids.map(({ slug, name }) => ({ slug, name })),
  )
  for (const raid of raids) {
    queryClient.setQueryData(questDetailQueryOptions(raid.slug).queryKey, raid)
  }
  queryClient.setQueryData(setVocabularyQueryOptions('').queryKey, {
    rows: GALLERY_SETS.map((set) => set.name),
    total: GALLERY_SETS.length,
  })
  const effects = GALLERY_FILTER_EFFECTS
  queryClient.setQueryData(effectVocabularyQueryOptions('').queryKey, {
    rows: effects,
    total: effects.length,
  })
  for (const effect of effects) {
    queryClient.setQueryData<ApiEffectDetail>(effectDetailQueryOptions(effect.slug).queryKey, {
      slug: effect.slug,
      name: effect.name,
      kind: effect.kind,
      category: 'ability',
      notes: [],
      verbose_name_template: null,
      description_template: null,
      wiki_url: null,
      default_value: null,
      default_value2: null,
      tier: null,
      bonuses: [],
      damage: [],
      items: { items: [], total: effect.item_count, limit: 0, offset: 0 },
      augments: { augments: [], total: effect.augment_count, limit: 0, offset: 0 },
      set_tiers: { set_tiers: [], total: effect.set_count, limit: 0, offset: 0 },
    })
  }
  queryClient.setQueryData(weaponAbilitiesQueryOptions().queryKey, [
    {
      slug: gallerySlug('strength'),
      name: 'Strength',
      sort_order: 0,
      attack_item_count: 12,
      damage_item_count: 14,
    },
    {
      slug: gallerySlug('dexterity'),
      name: 'Dexterity',
      sort_order: 1,
      attack_item_count: 8,
      damage_item_count: 3,
    },
  ])
  queryClient.setQueryData(itemMaterialsQueryOptions().queryKey, [
    { name: 'Steel', sort_order: 0, item_count: 12 },
    { name: 'Silver', sort_order: 1, item_count: 5 },
    { name: 'Crystal', sort_order: 2, item_count: 0 },
    { name: 'Adamantine'.repeat(4), sort_order: 3, item_count: 12345 },
  ])
  queryClient.setQueryData(socketTypesQueryOptions().queryKey, GALLERY_SOCKET_TYPES)
  queryClient.setQueryData(
    craftingSystemVocabularyQueryOptions().queryKey,
    GALLERY_CRAFTING_SYSTEMS,
  )
}
