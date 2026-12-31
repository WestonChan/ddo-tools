import type { AddressSearch } from '../../lib/addressSearch'
import { expect, expectTypeOf, it } from 'vitest'
import type { ApiQueryParameters } from '../../lib/api'
import type { AddressForm } from './filters/listAddress'
import { itemListAddress, itemListLink, type ItemList } from './itemListAddress'
import {
  DEFAULT_ITEM_MATCH_SOURCES,
  EMPTY_ITEM_FILTERS,
  ITEM_LIST_FILTERS,
  ITEM_MATCH_SOURCES,
  itemListParameters,
} from './queries/itemList'
import abilities from './queries/fixtures/weapon-abilities.json'
import materials from './queries/fixtures/item-materials.json'
import sockets from './queries/fixtures/augment-slot-types-filter-families.json'
import crafting from './queries/fixtures/crafting-systems.json'
import slots from './queries/fixtures/equipment-slots.json'
import packs from '../../lib/api/fixtures/adventure-packs.json'
import gem from './queries/fixtures/item-gem-of-many-facets.json'
import sets from './queries/fixtures/sets-page.json'
import effects from './queries/fixtures/effects-page.json'

const defaults: ItemList = { ...EMPTY_ITEM_FILTERS, ...DEFAULT_ITEM_MATCH_SOURCES, searchQuery: '' }
const options = {
  slot: slots.equipment_slots.map((row) => row.name),
  bonuses: effects.effects.map((row) => row.name),
  set: sets.sets.map((row) => row.name),
  attackAbility: abilities.weapon_abilities.map((row) => row.name),
  damageAbility: abilities.weapon_abilities.map((row) => row.name),
  material: materials.item_materials.map((row) => row.name),
  socket: sockets.augment_slot_types.map((row) => row.name),
  pack: packs.adventure_packs.map((row) => row.name),
  raid: gem.quests.filter((row) => row.is_raid).map((row) => row.slug),
  craftingSystem: crafting.crafting_systems.map((row) => row.slug),
} satisfies Record<keyof typeof ITEM_LIST_FILTERS, string[]>

function changedParameters(before: ApiQueryParameters, after: ApiQueryParameters): AddressSearch {
  return Object.fromEntries(
    Object.entries(after)
      .filter(([name, text]) => JSON.stringify(before[name]) !== JSON.stringify(text))
      .map(([name, text]) => [name, Array.isArray(text) ? text : [String(text)]]),
  )
}

function request(list: ItemList): ApiQueryParameters {
  return itemListParameters(list, list.searchQuery, list)
}

function checkField(change: Partial<ItemList>, active: Partial<ItemList> = {}): void {
  const { to, search } = itemListLink(change)
  expect(to).toBe('/resources/items')
  expect(itemListAddress.read(search)).toEqual({ hasList: true, list: { ...defaults, ...change } })
  const before = { ...defaults, ...active }
  const after = { ...before, ...change }
  expect(itemListAddress.sameList(before, after)).toBe(false)
  const written = itemListLink(after).search
  expect(itemListAddress.read(written).list).toEqual(after)
  expect(changedParameters(itemListLink(before).search, written)).toEqual(
    changedParameters(request(before), request(after)),
  )
  for (const name of Object.keys(search)) {
    const neighbour = name === 'q' ? { isRareOnly: true } : { searchQuery: 'shield' }
    expect(itemListAddress.read({ ...itemListLink(neighbour).search, [name]: [' '] }).list).toEqual(
      { ...defaults, ...neighbour },
    )
  }
}

it('writes every filter, mode and include setting alone and under its API name', () => {
  expect(itemListLink(defaults).search).toEqual({})
  const checked = new Set<string>()
  function check(change: Partial<ItemList>, active?: Partial<ItemList>): void {
    Object.keys(change).forEach((key) => checked.add(key))
    checkField(change, active)
  }
  for (const [key, { matchKey }] of Object.entries(ITEM_LIST_FILTERS)) {
    const selected = options[key as keyof typeof options].slice(0, 2)
    expect(selected).toHaveLength(2)
    const filter = { [key]: selected }
    check(filter, { bonuses: [options.bonuses[0]], set: [options.set[0]] })
    if (matchKey) check({ [matchKey]: 'all' }, filter)
  }
  for (const [key, source] of Object.entries(ITEM_MATCH_SOURCES)) {
    check({ [key]: !source.isIncludedByDefault }, { bonuses: options.bonuses })
  }
  check({ ml: { min: '1', max: '' } })
  check({ ml: { min: '', max: '36' } })
  check({ isRareOnly: true })
  check({ isRaidOnly: true })
  check({ searchQuery: "Mage's & +50%: strength" })
  expect(checked).toEqual(new Set(Object.keys(defaults)))
})

it('requires every field including modes', () => {
  type Form = AddressForm<ItemList>
  // @ts-expect-error A form must include modes even without selected values.
  expectTypeOf<Omit<Form, 'bonusMatch'>>().toExtend<Form>()
  // @ts-expect-error A form must include the search text.
  expectTypeOf<Omit<Form, 'searchQuery'>>().toExtend<Form>()
})
