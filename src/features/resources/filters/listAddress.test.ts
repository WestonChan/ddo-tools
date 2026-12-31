import { expect, it } from 'vitest'
import { parsedAddressSearch } from '../../../lib/addressSearch'
import {
  listAddress,
  textField,
  textsField,
  choiceField,
  booleanField,
  rangeField,
} from './listAddress'

const address = listAddress({
  query: textField('q'),
  packs: textsField('pack'),
  match: choiceField('bonus_match', ['any', 'all'], 'any'),
  isIncluded: booleanField('include_set_bonuses', false),
  isRare: booleanField('rare', false),
  levels: rangeField('min_level', 'max_level', { minimum: 1, maximum: 36 }),
})

it.each([
  ['bonus_match=all', true, 'bonus_match=all'],
  ['include_set_bonuses=true', true, 'include_set_bonuses=true'],
  ['rare=false', true, ''],
  ['min_level=abc', false, ''],
  ['utm=1', false, ''],
  ['pack=', false, ''],
  ['q=+++', false, ''],
  ['min_level=100&max_level=-3', true, 'min_level=1&max_level=36'],
  ['min_level=abc&max_level=9.6', true, 'max_level=10'],
  ['q=a&q=b&pack=X&pack=&pack=X&pack=Y&rare=true&rare=false', true, 'q=a&pack=X&pack=Y&rare=true'],
  ['q=007&bonus_match=bad&rare=yes&pack=++&min_level=Infinity', true, 'q=007'],
] as const)(
  'reads %s independently and recognises explicit defaults',
  (search, hasList, expected) => {
    const parsed = address.read(parsedAddressSearch(search))
    expect(parsed.hasList).toBe(hasList)
    expect(address.search(parsed.list)).toEqual(parsedAddressSearch(expected))
  },
)
