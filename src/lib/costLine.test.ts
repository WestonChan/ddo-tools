import { expect, it } from 'vitest'
import { createCostLine, costLineLabel } from './costLine'
import { slugFromPathSegment } from './api'

it.each([
  [1, 'Epic Ethereal Ingot', '1 × Epic Ethereal Ingot'],
  [40, 'Vistani Talisman', '40 × Vistani Talisman'],
  [20, 'Shred of Tapestry', '20 × Shred of Tapestry'],
])('formats %i of %s without changing the name', (quantity, name, label) => {
  expect(
    costLineLabel(
      createCostLine('vendor_currency', slugFromPathSegment('test-currency')!, name, quantity),
    ),
  ).toBe(label)
})
