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

it('corrects each field before writing and reads back the corrected list', () => {
  const typed = {
    query: '  ring ',
    packs: ['B', '', 'A', 'B', '  '],
    match: 'all' as const,
    isIncluded: true,
    isRare: false,
    levels: { min: '99', max: '7' },
  }
  const written = address.search(typed)
  expect(written).toEqual(
    parsedAddressSearch(
      'q=ring&pack=B&pack=A&bonus_match=all&include_set_bonuses=true&min_level=7&max_level=36',
    ),
  )
  const corrected = { ...typed, query: 'ring', packs: ['B', 'A'], levels: { min: '7', max: '36' } }
  expect(address.read(written)).toEqual({ hasList: true, list: corrected })
  expect(address.sameList(typed, corrected)).toBe(true)
})

it('omits a search and options made entirely of blanks', () => {
  const written = address.search({ query: '   ', packs: [' ', ''] })
  expect(written).toEqual({})
  expect(address.read(written).hasList).toBe(false)
})

it.each([
  ['pack=B&pack=A&q=ring', true],
  ['q=ring&rare=false&pack=A&pack=B&unknown=x', true],
  ['pack=A&q=+ring+&pack=B&pack=A', true],
  ['q=ring&pack=A&pack=C', false],
  ['q=ring&pack=A&pack=B&bonus_match=all', false],
] as const)(
  'compares corrected lists independently of parameter order for %s',
  (search, isSame) => {
    const left = address.read(parsedAddressSearch('q=ring&pack=A&pack=B')).list
    const right = address.read(parsedAddressSearch(search)).list
    expect(address.sameList(left, right)).toBe(isSame)
    expect(address.sameList(right, left)).toBe(isSame)
  },
)
