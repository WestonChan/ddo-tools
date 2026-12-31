import { useMemo } from 'react'
import type { LedgerColumnLayout, LedgerSort } from '../../components'
import { usePersistedState } from '../../hooks'
import { isRecord } from '../../lib/isRecord'
import { createPersistedRecordFamily, type PersistedRecordField } from '../../lib/persistedState'
import {
  DEFAULT_ITEM_MATCH_SOURCES,
  EMPTY_ITEM_FILTERS,
  ITEM_LIST_FILTERS,
  isItemSortColumn,
  type ItemListFilters,
  type ItemMatchSources,
} from './queries/itemList'
import { itemListAddress } from './itemListAddress'
import type { ListVisitStore } from './listVisits'
import type { ResourceCategory } from '../../lib/resourcePaths'

type OtherResourceCategory = Exclude<ResourceCategory, 'items'>
type OtherResourceFilters = Record<
  string,
  string | string[] | boolean | { min: string; max: string }
>
type ResourceFiltersByCategory = { items: ItemListFilters } & Record<
  OtherResourceCategory,
  OtherResourceFilters
>

export interface ResourceListState<Category extends ResourceCategory> extends ItemMatchSources {
  filters: ResourceFiltersByCategory[Category]
  selectedSort: LedgerSort | null
  columnOrder: string[]
  columnWidths: Record<string, number>
  searchQuery: string
  scrollTop: number
}

interface ResourceListConfiguration<Category extends ResourceCategory> {
  filters: ResourceFiltersByCategory[Category]
  initialSort: LedgerSort | null
}

const EMPTY_OTHER_FILTERS: OtherResourceFilters = {}
export const RESOURCE_LIST_CONFIGURATION: {
  [Category in ResourceCategory]: ResourceListConfiguration<Category>
} = {
  stats: { filters: EMPTY_OTHER_FILTERS, initialSort: null },
  enchantments: { filters: EMPTY_OTHER_FILTERS, initialSort: null },
  items: { filters: EMPTY_ITEM_FILTERS, initialSort: { key: 'ml', direction: 'desc' } },
  feats: { filters: EMPTY_OTHER_FILTERS, initialSort: null },
  enhancements: { filters: EMPTY_OTHER_FILTERS, initialSort: null },
  spells: { filters: EMPTY_OTHER_FILTERS, initialSort: null },
  augments: { filters: EMPTY_OTHER_FILTERS, initialSort: null },
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string')
}

function isRange(value: unknown): value is { min: string; max: string } {
  return isRecord(value) && typeof value.min === 'string' && typeof value.max === 'string'
}

function isOtherResourceFilters(value: unknown): value is OtherResourceFilters {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (filter) =>
        typeof filter === 'string' ||
        typeof filter === 'boolean' ||
        isStringArray(filter) ||
        isRange(filter),
    )
  )
}

function isItemListFilters(value: unknown): value is ItemListFilters {
  return (
    isRecord(value) &&
    isRange(value.ml) &&
    Object.entries(ITEM_LIST_FILTERS).every(
      ([key, entry]) =>
        isStringArray(value[key]) &&
        (entry.matchKey === null ||
          value[entry.matchKey] === 'any' ||
          value[entry.matchKey] === 'all'),
    ) &&
    typeof value.isRareOnly === 'boolean' &&
    typeof value.isRaidOnly === 'boolean'
  )
}

function isStoredSort(value: unknown): value is LedgerSort | null {
  return (
    value === null ||
    (isRecord(value) &&
      typeof value.key === 'string' &&
      value.key.length > 0 &&
      (value.direction === 'asc' || value.direction === 'desc'))
  )
}

function validatedFilters(
  candidate: unknown,
  category: ResourceCategory,
): ResourceFiltersByCategory[ResourceCategory] | undefined {
  if (category === 'items') {
    if (!isRecord(candidate)) return undefined
    const filters = { ...EMPTY_ITEM_FILTERS, ...candidate }
    if (!isItemListFilters(filters)) return undefined
    const keys = Object.keys(EMPTY_ITEM_FILTERS) as (keyof ItemListFilters)[]
    keys.forEach(<Key extends keyof ItemListFilters>(key: Key) => {
      filters[key] = itemListAddress.corrected(key, filters[key])
    })
    return filters
  }
  return isOtherResourceFilters(candidate) ? candidate : undefined
}

function validatedSort(
  candidate: unknown,
  category: ResourceCategory,
): LedgerSort | null | undefined {
  if (!isStoredSort(candidate)) return undefined
  if (category === 'items' && candidate !== null && !isItemSortColumn(candidate.key))
    return undefined
  return candidate
}

function storedMatchSource(
  source: keyof ItemMatchSources,
): PersistedRecordField<ResourceCategory, boolean> {
  return {
    storageArea: 'localStorage',
    defaultValue: () => DEFAULT_ITEM_MATCH_SOURCES[source],
    validatedValue: (candidate) => (typeof candidate === 'boolean' ? candidate : undefined),
  }
}

function validatedColumnWidths(candidate: unknown): Record<string, number> | undefined {
  if (!isRecord(candidate)) return undefined
  return Object.fromEntries(
    Object.entries(candidate).filter(
      ([, width]) => typeof width === 'number' && Number.isFinite(width) && width > 0,
    ),
  ) as Record<string, number>
}

const resourceListStateFamily = createPersistedRecordFamily<
  ResourceCategory,
  ResourceListState<ResourceCategory>
>({
  storageKeyFor: (category, storageArea) =>
    storageArea === 'localStorage'
      ? `ddo-tools:resource-list-preferences:${category}`
      : `ddo-tools:resource-list-tab-state:${category}`,
  fields: {
    filters: {
      storageArea: 'localStorage',
      defaultValue: (category) => RESOURCE_LIST_CONFIGURATION[category].filters,
      validatedValue: validatedFilters,
    },
    selectedSort: {
      storageArea: 'localStorage',
      defaultValue: () => null,
      validatedValue: validatedSort,
    },
    includesSetBonuses: storedMatchSource('includesSetBonuses'),
    includesCraftingOptions: storedMatchSource('includesCraftingOptions'),
    includesColorAugments: storedMatchSource('includesColorAugments'),
    includesRandomEffects: storedMatchSource('includesRandomEffects'),
    columnOrder: {
      storageArea: 'localStorage',
      defaultValue: () => [],
      validatedValue: (candidate) => (isStringArray(candidate) ? candidate : undefined),
    },
    columnWidths: {
      storageArea: 'localStorage',
      defaultValue: () => ({}),
      validatedValue: validatedColumnWidths,
    },
    searchQuery: {
      storageArea: 'sessionStorage',
      defaultValue: () => '',
      validatedValue: (candidate) => (typeof candidate === 'string' ? candidate : undefined),
    },
    scrollTop: {
      storageArea: 'sessionStorage',
      defaultValue: () => 0,
      validatedValue: (candidate) =>
        typeof candidate === 'number' && Number.isFinite(candidate) && candidate >= 0
          ? candidate
          : undefined,
    },
  },
})

function selectedFields<Fields extends object>(defaults: Fields, values: Fields): Fields {
  const selected = {} as Fields
  for (const key of Object.keys(defaults) as (keyof Fields)[]) selected[key] = values[key]
  return selected
}

type AddressedList<Category extends ResourceCategory> = ResourceFiltersByCategory[Category] &
  ItemMatchSources & { searchQuery: string }

export function resourceListVisitStore<Category extends ResourceCategory>(
  category: Category,
): ListVisitStore<AddressedList<Category>> {
  const store = resourceListStateFamily(category)
  return {
    subscribe: store.subscribe,
    snapshot() {
      const state = store.snapshot() as ResourceListState<Category>
      const list = Object.assign(
        {},
        state.filters,
        selectedFields(DEFAULT_ITEM_MATCH_SOURCES, state),
        { searchQuery: state.searchQuery },
      )
      return { list, scrollTop: state.scrollTop }
    },
    setScrollTop(scrollTop) {
      store.save({ scrollTop })
    },
    save({ list, scrollTop }) {
      store.save({
        filters: selectedFields(RESOURCE_LIST_CONFIGURATION[category].filters, list),
        ...selectedFields(DEFAULT_ITEM_MATCH_SOURCES, list),
        searchQuery: list.searchQuery,
        scrollTop,
      })
    },
  }
}

export function setResourceListState<Category extends ResourceCategory>(
  category: Category,
  change: Partial<ResourceListState<Category>>,
): void {
  resourceListStateFamily(category).save(change)
}

export function useResourceListState<Category extends ResourceCategory>(
  category: Category,
): ResourceListState<Category> {
  return usePersistedState(resourceListStateFamily(category)) as ResourceListState<Category>
}

export function useItemMatchSources({
  includesSetBonuses,
  includesCraftingOptions,
  includesColorAugments,
  includesRandomEffects,
}: ItemMatchSources): ItemMatchSources {
  return useMemo(
    (): ItemMatchSources => ({
      includesSetBonuses,
      includesCraftingOptions,
      includesColorAugments,
      includesRandomEffects,
    }),
    [includesSetBonuses, includesCraftingOptions, includesColorAugments, includesRandomEffects],
  )
}

export function useResourceListColumnLayout(category: ResourceCategory): LedgerColumnLayout {
  const { columnOrder, columnWidths } = useResourceListState(category)
  return useMemo(
    () => ({
      columnOrder,
      onColumnOrderChange: (nextOrder) =>
        setResourceListState(category, { columnOrder: nextOrder }),
      columnWidths,
      onColumnWidthsChange: (nextWidths) =>
        setResourceListState(category, { columnWidths: nextWidths }),
    }),
    [category, columnOrder, columnWidths],
  )
}
