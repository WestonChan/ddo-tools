import type { CardKind } from '../components/detail/cardReferences'
import type {
  MatchableItemFilterParameter,
  SingleValueItemFilterParameter,
} from '../../../lib/api/itemListParameters'
import {
  statBonusFilterValue,
  matchableFilterParameters,
  singleValueFilterParameters,
  type ApiQueryParameters,
  type ApiWeaponAbility,
  type ApiItemMaterial,
  type ApiAugmentSlotType,
  type ApiCraftingSystemRow,
} from '../../../lib/api'
import { plainFilterValueLabel, type FilterValueLabel } from '../filters/filterModel'
import { filterOptionSource, type DeclaredFilter } from '../filters/filterOptionSources'
import { SET_VOCABULARY_REQUEST } from './sets'
import { effectKindLabel } from './effectKindLabel'
import * as vocabularies from './itemFilterVocabularies'
import {
  ADVENTURE_PACK_VOCABULARY_REQUEST,
  EQUIPMENT_SLOT_VOCABULARY_REQUEST,
  WEAPON_ABILITY_VOCABULARY_REQUEST,
  ITEM_MATERIAL_VOCABULARY_REQUEST,
  SOCKET_TYPE_VOCABULARY_REQUEST,
  CRAFTING_SYSTEM_VOCABULARY_REQUEST,
  EFFECT_VOCABULARY_REQUEST,
  RAID_QUEST_VOCABULARY_REQUEST,
  type EffectVocabularyRow,
  type fetchEffectVocabulary,
  type RaidQuest,
  fetchItemSummaries,
  type ItemSummary,
} from './items'

export const ITEM_PAGE_SIZE = 200
export const ITEM_LEVEL_BOUNDS = { minimum: 1, maximum: 36 } as const
const ITEM_SORT_FIELD_BY_COLUMN = {
  name: 'name',
  ml: 'minimum_level',
  slot: 'slot',
  pack: 'pack',
  raid: 'is_raid',
  rare: 'is_rare',
} as const satisfies Record<string, string>

export type ItemColumnKey = keyof typeof ITEM_SORT_FIELD_BY_COLUMN

export const ITEM_COLUMN_KEYS = Object.keys(ITEM_SORT_FIELD_BY_COLUMN) as ItemColumnKey[]

export function isItemSortColumn(columnKey: string): columnKey is ItemColumnKey {
  return Object.hasOwn(ITEM_SORT_FIELD_BY_COLUMN, columnKey)
}

export interface ItemListFilters {
  ml: { min: string; max: string }
  slot: string[]
  bonuses: string[]
  bonusMatch: 'any' | 'all'
  set: string[]
  setMatch: 'any' | 'all'
  pack: string[]
  packMatch: 'any' | 'all'
  raid: string[]
  raidMatch: 'any' | 'all'
  attackAbility: string[]
  attackAbilityMatch: 'any' | 'all'
  damageAbility: string[]
  damageAbilityMatch: 'any' | 'all'
  material: string[]
  socket: string[]
  socketMatch: 'any' | 'all'
  craftingSystem: string[]
  craftingSystemMatch: 'any' | 'all'
  isRareOnly: boolean
  isRaidOnly: boolean
}

export interface ItemListSort {
  key: string
  direction: 'asc' | 'desc'
}

export const EMPTY_ITEM_FILTERS: ItemListFilters = {
  ml: { min: '', max: '' },
  slot: [],
  bonuses: [],
  bonusMatch: 'any',
  set: [],
  setMatch: 'any',
  pack: [],
  packMatch: 'any',
  raid: [],
  raidMatch: 'any',
  attackAbility: [],
  attackAbilityMatch: 'any',
  damageAbility: [],
  damageAbilityMatch: 'any',
  material: [],
  socket: [],
  socketMatch: 'any',
  craftingSystem: [],
  craftingSystemMatch: 'any',
  isRareOnly: false,
  isRaidOnly: false,
}

interface ItemMatchSourceDeclaration {
  parameter:
    'include_set_bonuses' | 'include_crafting' | 'include_color_augments' | 'include_random_effects'
  appliesTo: readonly ('bonuses' | 'set')[]
  isIncludedByDefault: boolean
  label: string
  hint: string
}

export const ITEM_MATCH_SOURCES = {
  includesSetBonuses: {
    parameter: 'include_set_bonuses',
    appliesTo: ['bonuses'],
    isIncludedByDefault: false,
    label: 'Include set bonuses',
    hint: 'Also match items whose set bonuses grant these',
  },
  includesCraftingOptions: {
    parameter: 'include_crafting',
    appliesTo: ['bonuses', 'set'],
    isIncludedByDefault: true,
    label: 'Include crafting options',
    hint: "Also match what the item's crafting slots can take",
  },
  includesColorAugments: {
    parameter: 'include_color_augments',
    appliesTo: ['bonuses', 'set'],
    isIncludedByDefault: false,
    label: 'Include color augments',
    hint: "Also match augments for the item's colored, Sun and Moon sockets",
  },
  includesRandomEffects: {
    parameter: 'include_random_effects',
    appliesTo: ['bonuses', 'set'],
    isIncludedByDefault: true,
    label: 'Include random effects',
    hint: 'Also match effects rolled on drop',
  },
} as const satisfies Record<string, ItemMatchSourceDeclaration>

export type ItemMatchSource = keyof typeof ITEM_MATCH_SOURCES

export type ItemMatchSources = Record<ItemMatchSource, boolean>

const ITEM_MATCH_SOURCE_ENTRIES = Object.entries(ITEM_MATCH_SOURCES) as [
  ItemMatchSource,
  ItemMatchSourceDeclaration,
][]

export const DEFAULT_ITEM_MATCH_SOURCES = Object.fromEntries(
  ITEM_MATCH_SOURCE_ENTRIES.map(([source, declaration]) => [
    source,
    declaration.isIncludedByDefault,
  ]),
) as ItemMatchSources

export function itemMatchSourcesFor(filterKey: 'bonuses' | 'set'): ItemMatchSource[] {
  return ITEM_MATCH_SOURCE_ENTRIES.filter(([, declaration]) =>
    declaration.appliesTo.includes(filterKey),
  ).map(([source]) => source)
}

export interface ItemPage {
  total: number
  items: ItemSummary[]
}

export interface ItemListScope {
  canListWeapons: boolean
}

type MultiValueItemFilterKey = {
  [Key in keyof ItemListFilters]: ItemListFilters[Key] extends string[] ? Key : never
}[keyof ItemListFilters]

export type ItemFilterCardKind = Extract<
  CardKind,
  'quest' | 'socket' | 'enchantment' | 'craftingSystem'
>
type ItemFilterChip = Omit<
  Extract<DeclaredFilter<ItemListFilters, ItemFilterCardKind>, { kind: 'multi' }>,
  'key' | 'kind' | 'matchKey' | 'parameter'
>
type ItemMatchKey = NonNullable<
  Extract<DeclaredFilter<ItemListFilters, ItemFilterCardKind>, { kind: 'multi' }>['matchKey']
>
type ItemFilterDeclaration = ItemFilterChip & { isWeaponOnly: boolean } & (
    | { parameter: MatchableItemFilterParameter; matchKey: ItemMatchKey }
    | { parameter: SingleValueItemFilterParameter; matchKey: null }
  )

function createMatchableItemFilterDeclaration<Key extends ItemMatchKey>(
  parameter: MatchableItemFilterParameter,
  matchKey: Key,
  chip: ItemFilterChip & { isWeaponOnly?: boolean },
): ItemFilterChip & {
  isWeaponOnly: boolean
  parameter: MatchableItemFilterParameter
  matchKey: Key
} {
  return { isWeaponOnly: false, ...chip, parameter, matchKey }
}

function createSingleValueItemFilterDeclaration(
  parameter: SingleValueItemFilterParameter,
  chip: ItemFilterChip,
): Extract<ItemFilterDeclaration, { matchKey: null }> {
  return { isWeaponOnly: false, ...chip, parameter, matchKey: null }
}

const ANY_BONUS_TYPE_LABEL = 'Any type'
const BONUS_TYPE_SEPARATOR = /:(?=\S)/

function bonusFilterLabel(
  value: string,
  bonusRows: readonly EffectVocabularyRow[] | undefined,
): FilterValueLabel {
  const separatorIndex = value.search(BONUS_TYPE_SEPARATOR)
  if (separatorIndex >= 0)
    return { name: value.slice(0, separatorIndex), qualifier: value.slice(separatorIndex + 1) }
  if (!bonusRows) return { name: value, pendingQualifier: ANY_BONUS_TYPE_LABEL }
  const isStatWithTypes = bonusRows.some(
    (row) => row.name === value && row.kind === 'stat' && row.bonus_types.length > 0,
  )
  return isStatWithTypes ? { name: value, qualifier: ANY_BONUS_TYPE_LABEL } : { name: value }
}

export const ITEM_LIST_FILTERS = {
  slot: createSingleValueItemFilterDeclaration('slot', {
    label: 'Gear slot',
    group: 'item',
    searchPlaceholder: 'Find a slot…',

    optionSource: filterOptionSource<ItemListFilters, string[]>({
      request: EQUIPMENT_SLOT_VOCABULARY_REQUEST,
      restoredLabelSource: 'value',
      queryOptions: vocabularies.equipmentSlotNamesQueryOptions,

      toOptionSet: ({ shown }) => {
        return { options: (shown ?? []).map((name) => ({ value: name, label: name })) }
      },
    }),
  }),
  bonuses: createMatchableItemFilterDeclaration('bonus', 'bonusMatch', {
    label: 'Bonuses',
    group: 'item',
    searchPlaceholder: 'Stat, group or enchantment…',
    hoverKind: 'enchantment',
    shouldPreserveOptionOrder: true,
    optionSource: filterOptionSource<
      ItemListFilters,
      Awaited<ReturnType<typeof fetchEffectVocabulary>>
    >({
      request: EFFECT_VOCABULARY_REQUEST,
      restoredLabelSource: 'value',
      isVocabularyNeededToLabel: (value) => !BONUS_TYPE_SEPARATOR.test(value),
      queryOptions: vocabularies.effectVocabularyQueryOptions,
      isServerSearched: true,
      toOptionSet: ({ shown, unsearched, values }) => {
        return {
          optionCount: unsearched?.total ?? shown?.rows.length ?? 0,
          selectedOptionLabels: new Map(
            values.bonuses.map((value) => [value, bonusFilterLabel(value, unsearched?.rows)]),
          ),
          options: (shown?.rows ?? []).map((row) => {
            const selectedTypes = row.bonus_types.filter((bonusType) =>
              values.bonuses.includes(statBonusFilterValue(row.name, bonusType.name)),
            )
            const typeLabel =
              selectedTypes.length === 0
                ? ANY_BONUS_TYPE_LABEL
                : selectedTypes.length === 1
                  ? selectedTypes[0].name
                  : `${selectedTypes.length} types`
            return {
              key: row.slug,
              detailSlug: row.slug,
              matchedAlias: row.matchedAlias,
              value: row.name,
              label: row.name,
              caption:
                row.kind === 'stat'
                  ? [effectKindLabel(row.kind), typeLabel]
                  : [effectKindLabel(row.kind)],
              children:
                row.kind === 'stat'
                  ? row.bonus_types.map((bonusType) => ({
                      value: statBonusFilterValue(row.name, bonusType.name),
                      label: plainFilterValueLabel({ name: row.name, qualifier: bonusType.name }),
                      nestedLabel: bonusType.name,
                      itemCount: bonusType.item_count,
                      detailSlug: row.slug,
                      matchedAlias: row.matchedAlias,
                    }))
                  : undefined,
            }
          }),
        }
      },
    }),
  }),
  set: createMatchableItemFilterDeclaration('set', 'setMatch', {
    label: 'Set',
    group: 'item',
    searchPlaceholder: 'Find a set…',
    shouldPreserveOptionOrder: true,
    optionSource: filterOptionSource<ItemListFilters, { rows: string[]; total: number }>({
      request: SET_VOCABULARY_REQUEST,
      restoredLabelSource: 'value',
      queryOptions: vocabularies.setVocabularyQueryOptions,
      isServerSearched: true,
      toOptionSet: ({ shown, unsearched }) => {
        return {
          options: (shown?.rows ?? []).map((name) => ({ value: name, label: name })),
          optionCount: unsearched?.total ?? shown?.rows.length ?? 0,
        }
      },
    }),
  }),
  attackAbility: createMatchableItemFilterDeclaration('attack_ability', 'attackAbilityMatch', {
    label: 'Attack ability',
    group: 'item',
    searchPlaceholder: 'Find attack ability…',
    isWeaponOnly: true,
    hoverKind: 'enchantment',
    shouldPreserveOptionOrder: true,
    optionSource: filterOptionSource<ItemListFilters, ApiWeaponAbility[]>({
      request: WEAPON_ABILITY_VOCABULARY_REQUEST,
      restoredLabelSource: 'value',
      queryOptions: vocabularies.weaponAbilitiesQueryOptions,

      toOptionSet: ({ shown }) => {
        return {
          options: (shown ?? []).map((row) => ({
            value: row.name,
            label: row.name,
            itemCount: row.attack_item_count,
            detailSlug: row.slug,
          })),
        }
      },
    }),
  }),
  damageAbility: createMatchableItemFilterDeclaration('damage_ability', 'damageAbilityMatch', {
    label: 'Damage ability',
    group: 'item',
    searchPlaceholder: 'Find damage ability…',
    isWeaponOnly: true,
    hoverKind: 'enchantment',
    shouldPreserveOptionOrder: true,
    optionSource: filterOptionSource<ItemListFilters, ApiWeaponAbility[]>({
      request: WEAPON_ABILITY_VOCABULARY_REQUEST,
      restoredLabelSource: 'value',
      queryOptions: vocabularies.weaponAbilitiesQueryOptions,

      toOptionSet: ({ shown }) => {
        return {
          options: (shown ?? []).map((row) => ({
            value: row.name,
            label: row.name,
            itemCount: row.damage_item_count,
            detailSlug: row.slug,
          })),
        }
      },
    }),
  }),
  material: createSingleValueItemFilterDeclaration('material', {
    label: 'Material',
    group: 'item',
    searchPlaceholder: 'Find material…',
    shouldPreserveOptionOrder: true,
    optionSource: filterOptionSource<ItemListFilters, ApiItemMaterial[]>({
      request: ITEM_MATERIAL_VOCABULARY_REQUEST,
      restoredLabelSource: 'value',
      queryOptions: vocabularies.itemMaterialsQueryOptions,

      toOptionSet: ({ shown }) => {
        return {
          options: (shown ?? []).map((row) => ({
            value: row.name,
            label: row.name,
            itemCount: row.item_count,
          })),
        }
      },
    }),
  }),
  socket: createMatchableItemFilterDeclaration('socket', 'socketMatch', {
    label: 'Socket',
    group: 'item',
    searchPlaceholder: 'Find socket…',
    hoverKind: 'socket',
    shouldPreserveOptionOrder: true,
    optionSource: filterOptionSource<ItemListFilters, ApiAugmentSlotType[]>({
      request: SOCKET_TYPE_VOCABULARY_REQUEST,
      restoredLabelSource: 'value',
      queryOptions: vocabularies.socketTypesQueryOptions,

      toOptionSet: ({ shown }) => {
        return {
          options: (shown ?? []).map((row) => ({
            value: row.label,
            label: row.label,
            itemCount: row.item_count,
            detailSlug: row.slug,
          })),
        }
      },
    }),
  }),
  pack: createMatchableItemFilterDeclaration('pack', 'packMatch', {
    label: 'Pack',
    group: 'source',
    searchPlaceholder: 'Find a pack…',

    optionSource: filterOptionSource<ItemListFilters, string[]>({
      request: ADVENTURE_PACK_VOCABULARY_REQUEST,
      restoredLabelSource: 'value',
      queryOptions: vocabularies.adventurePackNamesQueryOptions,

      toOptionSet: ({ shown }) => {
        return { options: (shown ?? []).map((name) => ({ value: name, label: name })) }
      },
    }),
  }),
  raid: createMatchableItemFilterDeclaration('quest', 'raidMatch', {
    label: 'Raid',
    group: 'source',
    searchPlaceholder: 'Find a raid…',
    hoverKind: 'quest',

    optionSource: filterOptionSource<ItemListFilters, RaidQuest[]>({
      request: RAID_QUEST_VOCABULARY_REQUEST,
      restoredLabelSource: 'vocabulary',
      queryOptions: vocabularies.raidQuestsQueryOptions,

      toOptionSet: ({ shown }) => {
        return {
          options: (shown ?? []).map((row) => ({
            value: row.slug,
            label: row.name,
            detailSlug: row.slug,
          })),
        }
      },
    }),
  }),
  craftingSystem: createMatchableItemFilterDeclaration('crafting_system', 'craftingSystemMatch', {
    label: 'Crafting system',
    hoverKind: 'craftingSystem',
    group: 'source',
    searchPlaceholder: 'Find crafting system…',
    shouldPreserveOptionOrder: true,
    optionSource: filterOptionSource<ItemListFilters, ApiCraftingSystemRow[]>({
      request: CRAFTING_SYSTEM_VOCABULARY_REQUEST,
      restoredLabelSource: 'vocabulary',
      queryOptions: vocabularies.craftingSystemVocabularyQueryOptions,

      toOptionSet: ({ shown }) => {
        return {
          options: (shown ?? []).map((row) => ({
            value: row.slug,
            detailSlug: row.slug,
            label: row.name,
            itemCount: row.item_count,
          })),
        }
      },
    }),
  }),
} satisfies Record<MultiValueItemFilterKey, ItemFilterDeclaration>

export function declaredItemFilters(
  scope: ItemListScope,
): DeclaredFilter<ItemListFilters, ItemFilterCardKind>[] {
  return [
    {
      key: 'ml',
      label: 'ML range',
      shortLabel: 'ML',
      accessibleName: 'Minimum level',
      kind: 'range',
      group: 'item',
      range: {
        minLabel: 'Min ML',
        maxLabel: 'Max ML',
        ...ITEM_LEVEL_BOUNDS,
        minPlaceholder: String(ITEM_LEVEL_BOUNDS.minimum),
        maxPlaceholder: String(ITEM_LEVEL_BOUNDS.maximum),
        hint: 'Either bound can be blank. Applies on Enter or when you leave the field.',
      },
    },
    ...Object.entries(ITEM_LIST_FILTERS).flatMap(
      ([key, entry]): DeclaredFilter<ItemListFilters, ItemFilterCardKind>[] => {
        if (entry.isWeaponOnly && !scope.canListWeapons) return []
        return [
          {
            ...entry,
            key: key as MultiValueItemFilterKey,
            kind: 'multi',
            matchKey: entry.matchKey ?? undefined,
          },
        ]
      },
    ),
    {
      key: 'isRareOnly',
      label: 'Rare only',
      kind: 'toggle',
      group: 'loot',
      appliedGroupLabel: 'Show',
    },
    {
      key: 'isRaidOnly',
      label: 'Raid only',
      kind: 'toggle',
      group: 'loot',
      appliedGroupLabel: 'Show',
    },
  ]
}

export function itemListParameters(
  filters: ItemListFilters,
  searchQuery: string,
  matchSources: ItemMatchSources,
  offset = 0,
  sort: ItemListSort | null = null,
  scope: ItemListScope = { canListWeapons: true },
): ApiQueryParameters {
  const sortField =
    sort && isItemSortColumn(sort.key) ? ITEM_SORT_FIELD_BY_COLUMN[sort.key] : undefined
  const parameters: ApiQueryParameters = itemMatchParameters(filters, matchSources, searchQuery)
  for (const [key, entry] of Object.entries(ITEM_LIST_FILTERS)) {
    if (key === 'bonuses' || key === 'set') continue
    if (entry.isWeaponOnly && !scope.canListWeapons) continue
    const values = filters[key as MultiValueItemFilterKey]
    Object.assign(
      parameters,
      entry.matchKey === null
        ? singleValueFilterParameters(entry.parameter, values)
        : matchableFilterParameters(entry.parameter, values, filters[entry.matchKey]),
    )
  }
  return {
    ...parameters,
    min_level: filters.ml.min || undefined,
    max_level: filters.ml.max || undefined,
    rare: filters.isRareOnly,
    raid: filters.isRaidOnly,
    sort: sortField
      ? [
          `${sort?.direction === 'desc' ? '-' : ''}${sortField}`,
          ...(sortField === 'name' ? [] : ['name']),
        ]
      : undefined,
    limit: ITEM_PAGE_SIZE,
    offset,
  }
}

export const ITEM_MATCH_PARAMETER_NAMES = [
  'q',
  ...(['bonuses', 'set'] as const).flatMap((key) => [
    ITEM_LIST_FILTERS[key].parameter,
    `${ITEM_LIST_FILTERS[key].parameter}_match`,
  ]),
  ...ITEM_MATCH_SOURCE_ENTRIES.map(([, declaration]) => declaration.parameter),
]

export function itemMatchParameters(
  filters: Pick<ItemListFilters, 'bonuses' | 'bonusMatch' | 'set' | 'setMatch'>,
  matchSources: ItemMatchSources,
  searchQuery = '',
): ApiQueryParameters {
  const parameters: ApiQueryParameters = { q: searchQuery.trim() || undefined }
  for (const key of ['bonuses', 'set'] as const) {
    const declaration = ITEM_LIST_FILTERS[key]
    Object.assign(
      parameters,
      matchableFilterParameters(declaration.parameter, filters[key], filters[declaration.matchKey]),
    )
  }
  for (const [source, declaration] of ITEM_MATCH_SOURCE_ENTRIES) {
    parameters[declaration.parameter] =
      declaration.appliesTo.some((filterKey) => filters[filterKey].length > 0) &&
      matchSources[source]
  }
  return parameters
}

export async function fetchItemPage(
  filters: ItemListFilters,
  searchQuery: string,
  matchSources: ItemMatchSources,
  offset = 0,
  sort: ItemListSort | null = null,
  scope: ItemListScope = { canListWeapons: true },
): Promise<ItemPage> {
  return fetchItemSummaries(
    itemListParameters(filters, searchQuery, matchSources, offset, sort, scope),
  )
}
