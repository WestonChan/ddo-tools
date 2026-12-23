import { afterEach, expect, it, vi } from 'vitest'
import { API_RESPONSE_ERROR, API_COST_LINE_KINDS, type ApiCostLine } from '../../../lib/api'
import { costLineLabel } from '../../../lib/costLine'
import { apiFixture } from '../../../test/apiFixture'
import openapi from '../../../lib/api/openapi/v1.json'
import vendorResponse from '../../../test/fixtures/vendor-morten-edgewright.json'
import itemResponse from './fixtures/item-shining-reliquary-longsword.json'
import augmentResponse from './fixtures/augment-alluring-elocution.json'
import craftingSystemResponse from './fixtures/crafting-system-stone-of-change.json'
import craftedItemResponse from './fixtures/item-epic-adherents-pendant.json'
import { toCostLine } from './costLines'
import { fetchAugment, fetchItem } from './items'
import { fetchCraftingSystem, fetchVendor } from './sources'

const item = apiFixture(itemResponse)
const vendor = apiFixture(vendorResponse)
const augment = apiFixture(augmentResponse)
const craftingSystem = apiFixture(craftingSystemResponse)
const craftedItem = apiFixture(craftedItemResponse)
const capturedCostLines = [
  ...item.vendors.flatMap((vendor) => vendor.price),
  ...vendor.items.flatMap((item) => item.price),
  ...augment.crafting.flatMap((recipe) => recipe.cost),
  ...craftingSystem.recipes.flatMap((recipe) => recipe.cost),
]

afterEach(() => vi.restoreAllMocks())

it('declares exactly the cost line kinds in the captured API document', () => {
  expect(API_COST_LINE_KINDS).toEqual(openapi.components.schemas.CostLine.properties.kind.enum)
})

it.each(openapi.components.schemas.CostLine.properties.kind.enum)(
  'maps and labels every captured %s cost line',
  (kind) => {
    const lines = capturedCostLines.filter((line) => line.kind === kind)
    expect(lines, `No captured line for declared cost kind: ${kind}`).not.toHaveLength(0)
    for (const line of lines) {
      const mapped = toCostLine(line as ApiCostLine, '/v1/items')
      expect(mapped).toEqual({
        kind: line.kind,
        slug: line.slug,
        name: line.name,
        quantity: line.quantity,
      })
      expect(costLineLabel(mapped)).toBe(`${line.quantity} × ${line.name}`)
    }
  },
)

const costLineReaders = [
  {
    name: 'item crafting source recipes',
    response: craftedItem,
    line: craftedItem.sources[0].recipes[0].cost[0],
    fetch: fetchItem,
    path: `/v1/items/${craftedItem.slug}`,
    fieldPrefix: 'sources[0].recipes[0].cost[0].',
  },
  {
    name: 'item vendors',
    response: item,
    line: item.vendors[0].price[0],
    fetch: fetchItem,
    path: `/v1/items/${item.slug}`,
    fieldPrefix: 'vendors[0].price[0].',
  },
  {
    name: 'vendor items',
    response: vendor,
    line: vendor.items[0].price[0],
    fetch: fetchVendor,
    path: `/v1/vendors/${vendor.slug}`,
    fieldPrefix: 'items[0].price[0].',
  },
  {
    name: 'augment recipes',
    response: augment,
    line: augment.crafting[0].cost[0],
    fetch: fetchAugment,
    path: `/v1/augments/${augment.slug}`,
    fieldPrefix: 'crafting[0].cost[0].',
  },
  {
    name: 'crafting system recipes',
    response: craftingSystem,
    line: craftingSystem.recipes[0].cost[0],
    fetch: fetchCraftingSystem,
    path: `/v1/crafting-systems/${craftingSystem.slug}`,
    fieldPrefix: 'recipes[0].cost[0].',
  },
]

for (const reader of costLineReaders) {
  it.each([
    ['kind', undefined],
    ['slug', undefined],
    ['kind', null],
    ['slug', null],
    ['kind', 2],
    ['slug', 2],
    ['name', undefined],
    ['quantity', undefined],
    ['name', null],
    ['quantity', null],
    ['name', 2],
    ['quantity', '2'],
  ] as const)(
    `rejects ${reader.name} with invalid %s (%s) as an invalid response`,
    async (field, value) => {
      const invalid = structuredClone({ response: reader.response, line: reader.line })
      Object.assign(invalid.line, { [field]: value })
      vi.spyOn(globalThis, 'fetch').mockImplementation(
        async () => new Response(JSON.stringify(invalid.response)),
      )
      await expect(reader.fetch(reader.response.slug)).rejects.toMatchObject({
        kind: API_RESPONSE_ERROR,
        message: `Invalid response for ${reader.path}: ${reader.fieldPrefix}${field}`,
      })
    },
  )
}
