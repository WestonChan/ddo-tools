import { it, expect } from 'vitest'
import { apiFixture } from '../../../test/apiFixture'
import type { ApiItemRow } from '../../../lib/api'
import { toItemSummary } from '../queries/items'
import ring from '../queries/fixtures/data-build-search-ring.json'
import mixed from '../queries/fixtures/data-build-search-mixed.json'
import tiers from '../queries/fixtures/data-build-search-tiers.json'
import pack from '../queries/fixtures/data-build-search-pack.json'
import choice from '../queries/fixtures/data-build-search-choice.json'
import bonus from '../queries/fixtures/items-match-strength-page.json'
import setMatch from '../queries/fixtures/items-match-slavelords-set.json'
import { itemMatchReasons } from './itemMatchReasons'

const columns = ['name', 'slot', 'pack']
it.each([...ring.items, ...mixed.items])(
  'leaves the visible slot out of $name and answers Wisdom once',
  (row) => {
    const item = toItemSummary(apiFixture(row) as ApiItemRow)
    expect(itemMatchReasons(item, columns)).toBe(
      row.matched.reasons.find((reason) => reason.words.includes('wisdom'))!.text,
    )
  },
)
it.each([...tiers.items, ...choice.items, ...bonus.items, ...setMatch.items])(
  'keeps the served order of hidden reasons on $name',
  (row) => {
    const item = toItemSummary(apiFixture(row) as ApiItemRow)
    expect(itemMatchReasons(item, columns)).toBe(
      row.matched.reasons.map((reason) => reason.text).join(', '),
    )
  },
)
it('counts only the first pack and only while shown', () => {
  const row = pack.items[0]
  const item = toItemSummary(apiFixture(row) as ApiItemRow)
  expect(itemMatchReasons(item, columns)).toBe('')
  expect(itemMatchReasons(item, ['name', 'slot'])).toBe(row.matched.reasons[0].text)
})
