import { expect, it } from 'vitest'
import { apiFixture } from './apiFixture'
import { focusRingItemFixture, pinnedItemFixtures } from '../../e2e/itemFixtures'

it.each([
  ['focus-ring item', focusRingItemFixture],
  ['pinned items', pinnedItemFixtures],
] as const)(
  'accepts the actual %s builder with item-wide unique slot positions',
  (_name, fixture) => {
    expect(() => apiFixture(fixture)).not.toThrow()
  },
)

it.each(['augment_sockets', 'crafting_slots', 'random_effects'] as const)(
  'rejects repeated positions involving %s',
  (collection) => {
    const item = focusRingItemFixture
    const slot = item.augment_sockets[0]
    const response = {
      items: [
        {
          ...item,
          augment_sockets: [slot],
          crafting_slots: [],
          random_effects: [],
          [collection]: [slot, slot],
        },
      ],
    }
    expect(() => apiFixture(response)).toThrow('Repeated item slot position: 0')
  },
)

it.each([
  ['augment_sockets', 'crafting_slots'],
  ['augment_sockets', 'random_effects'],
  ['crafting_slots', 'random_effects'],
] as const)('rejects a position shared by %s and %s', (left, right) => {
  const slot = focusRingItemFixture.augment_sockets[0]
  expect(() => apiFixture({ [left]: [slot], [right]: [slot] })).toThrow(
    'Repeated item slot position: 0',
  )
})

it.each(['Bad Slug', '', 123])('rejects invalid nested captured identity %j', (slug) => {
  expect(() => apiFixture({ rows: [{ effect_slug: slug }] })).toThrow('Invalid captured slug')
})

it('accepts every identity in the captured API responses without changing their contents', () => {
  const captures = import.meta.glob(
    [
      '../features/resources/queries/fixtures/*.json',
      '../lib/api/fixtures/*.json',
      './fixtures/*.json',
    ],
    { eager: true, import: 'default' },
  )
  expect(Object.keys(captures).length).toBeGreaterThan(0)
  for (const capture of Object.values(captures)) expect(apiFixture(capture)).toBe(capture)
})
