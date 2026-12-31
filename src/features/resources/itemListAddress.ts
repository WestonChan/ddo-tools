import type { AddressSearch } from '../../lib/addressSearch'
import { resourceCategoryPath } from '../../lib/resourcePaths'
import {
  type AddressForm,
  booleanField,
  choiceField,
  listAddress,
  rangeField,
  textField,
  textsField,
} from './filters/listAddress'
import {
  EMPTY_ITEM_FILTERS,
  ITEM_LEVEL_BOUNDS,
  ITEM_LIST_FILTERS,
  ITEM_MATCH_SOURCES,
  type ItemListFilters,
  type ItemMatchSources,
} from './queries/itemList'

export type ItemList = ItemListFilters & ItemMatchSources & { searchQuery: string }

type OptionFilters = typeof ITEM_LIST_FILTERS
type OptionKey = keyof OptionFilters | NonNullable<OptionFilters[keyof OptionFilters]['matchKey']>

const optionFields = Object.fromEntries(
  Object.entries(ITEM_LIST_FILTERS).flatMap(([key, { parameter, matchKey }]) => {
    const fields: [string, AddressForm<ItemListFilters>[OptionKey]][] = [
      [key, textsField(parameter)],
    ]
    if (matchKey)
      fields.push([
        matchKey,
        choiceField(`${parameter}_match`, ['any', 'all'], EMPTY_ITEM_FILTERS[matchKey]),
      ])
    return fields
  }),
) as AddressForm<Pick<ItemListFilters, OptionKey>>

const includeFields = Object.fromEntries(
  Object.entries(ITEM_MATCH_SOURCES).map(([key, source]) => [
    key,
    booleanField(source.parameter, source.isIncludedByDefault),
  ]),
) as AddressForm<ItemMatchSources>

export const itemListAddress = listAddress<ItemList>({
  ...optionFields,
  ...includeFields,
  ml: rangeField('min_level', 'max_level', ITEM_LEVEL_BOUNDS),
  isRareOnly: booleanField('rare', EMPTY_ITEM_FILTERS.isRareOnly),
  isRaidOnly: booleanField('raid', EMPTY_ITEM_FILTERS.isRaidOnly),
  searchQuery: textField('q'),
})

export function itemListLink(list: Partial<ItemList>): { to: string; search: AddressSearch } {
  return { to: resourceCategoryPath('items'), search: itemListAddress.search(list) }
}
