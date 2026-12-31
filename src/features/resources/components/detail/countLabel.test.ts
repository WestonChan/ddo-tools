import { expect, it } from 'vitest'
import { countLabel } from './countLabel'
it.each([
  [0, 'item', '0 items'],
  [1, 'item', '1 item'],
  [1200, 'item', '1,200 items'],
  [1, 'bonus', '1 bonus'],
  [2, 'bonus', '2 bonuses'],
] as const)('formats %i %s', (count, noun, label) => {
  expect(countLabel(count, noun)).toBe(label)
})
