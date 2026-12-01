import { expect, it } from 'vitest'
import { hoverPrefetchNeighbours } from './hoverPrefetchNeighbours'

const entries = Array.from({ length: 30 }, (_, index) => index)

it.each([
  { index: 15, start: 3, end: 28 },
  { index: 0, start: 0, end: 13 },
  { index: 29, start: 17, end: 30 },
])(
  'includes twelve neighbours on each side within the list at index $index',
  ({ index, start, end }) => {
    expect(hoverPrefetchNeighbours(entries, index)).toEqual(entries.slice(start, end))
  },
)

it('returns no neighbours when the hovered row has no index', () => {
  expect(hoverPrefetchNeighbours(entries, undefined)).toEqual([])
})
