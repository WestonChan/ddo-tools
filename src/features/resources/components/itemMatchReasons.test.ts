import { it, expect } from 'vitest'
import { apiFixture } from '../../../test/apiFixture'
import type { ApiItemRow } from '../../../lib/api'
import { toItemSummary } from '../queries/items'
import level from '../queries/fixtures/data-build-search-level.json'
import armor from '../queries/fixtures/data-build-search-armor.json'
import ring from '../queries/fixtures/data-build-search-ring.json'
import mixed from '../queries/fixtures/data-build-search-mixed.json'
import tiers from '../queries/fixtures/data-build-search-tiers.json'
import packs from '../queries/fixtures/data-build-search-packs.json'
import pack from '../queries/fixtures/data-build-search-pack.json'
import choice from '../queries/fixtures/data-build-search-choice.json'
import bonus from '../queries/fixtures/items-match-strength-page.json'
import setMatch from '../queries/fixtures/items-match-slavelords-set.json'
import { itemMatchReasons } from './itemMatchReasons'

const columns = ['name', 'slot', 'pack']
it.each([
  [level.items[0], 'ML 29'],
  [armor.items[0], 'Armor bonus 12'],
] as const)('uses the card label when the figure has no visible column', (row, label) => {
  const item = toItemSummary(apiFixture(row) as ApiItemRow)
  expect(itemMatchReasons(item, columns).map((reason) => reason.text)).toEqual([label])
})
it.each([...ring.items, ...mixed.items])(
  'leaves the visible slot out of $name and answers Wisdom once',
  (row) => {
    const item = toItemSummary(apiFixture(row) as ApiItemRow)
    expect(
      itemMatchReasons(item, columns)
        .map((reason) => reason.text)
        .join(', '),
    ).toBe(row.matched.reasons.find((reason) => reason.words.includes('wisdom'))!.text)
  },
)
it.each([...tiers.items, ...choice.items, ...bonus.items, ...setMatch.items])(
  'keeps the served order of hidden reasons on $name',
  (row) => {
    const item = toItemSummary(apiFixture(row) as ApiItemRow)
    expect(
      itemMatchReasons(item, columns)
        .map((reason) => reason.text)
        .join(', '),
    ).toBe(row.matched.reasons.map((reason) => reason.text).join(', '))
  },
)
it('keeps the second pack once when the first pack shows only one of its words', () => {
  const row = packs.items[0]
  const item = toItemSummary(apiFixture(row) as ApiItemRow)
  const [reason] = row.matched.reasons
  expect(reason.words.map((word) => row.packs[0].name.toLowerCase().includes(word))).toEqual([
    false,
    true,
  ])
  expect(
    itemMatchReasons(item, columns)
      .map((reason) => reason.text)
      .join(', '),
  ).toBe(reason.text)
})

it('counts the displayed pack only while shown', () => {
  const row = pack.items[0]
  const item = toItemSummary(apiFixture(row) as ApiItemRow)
  expect(
    itemMatchReasons(item, columns)
      .map((reason) => reason.text)
      .join(', '),
  ).toBe('')
  expect(itemMatchReasons(item, ['name', 'slot'])[0].text).toBe(row.matched.reasons[0].text)
})
