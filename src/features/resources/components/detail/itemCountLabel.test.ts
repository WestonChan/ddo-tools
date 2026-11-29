import { expect, it } from 'vitest'
import { formattedItemCount, itemCountLabel } from './itemCountLabel'

it.each([
  [0, '0', '0 items'],
  [1, '1', '1 item'],
  [1200, '1,200', '1,200 items'],
] as const)('formats an item count of %i consistently', (count, number, label) => {
  expect(formattedItemCount(count)).toBe(number)
  expect(itemCountLabel(count)).toBe(label)
})
