import type { ApiCraftingSystemDetail } from '../../../../lib/api'
import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import {
  API_COST_LINE_KINDS,
  type ApiCostLine,
  type ApiItemDetail,
  type ApiVendorDetail,
  slugFromPathSegment,
} from '../../../../lib/api'
import { CostLineList, HoverCardProvider } from '../../../../components'
import { render } from '../../../../test/renderWithQueryClient'
import { apiFixture } from '../../../../test/apiFixture'
import vendorResponse from '../../queries/fixtures/vendor-steps-obliss.json'
import mortenResponse from '../../../../test/fixtures/vendor-morten-edgewright.json'
import itemResponse from '../../queries/fixtures/item-shining-reliquary-longsword.json'
import augmentResponse from '../../queries/fixtures/augment-alluring-elocution.json'
import systemResponse from '../../queries/fixtures/crafting-system-stone-of-change.json'
import { toCostLine } from '../../queries/costLines'
import { toItem } from '../../queries/items'
import { toVendor, toCraftingSystem } from '../../queries/sources'
import { sourceDetailQueryOptions } from '../../queries/useItems'
import { COST_LINE_TARGETS } from './costLineTargets'
import { resourceCostLines } from './resourceCostLines'
import { ItemDetailCard, ItemHoverCard } from './ItemDetailCard'

const vendor = apiFixture(vendorResponse)
const item = apiFixture(itemResponse)
const system = apiFixture(systemResponse)
const lines = [
  ...item.vendors.flatMap((vendor) => vendor.price),
  ...apiFixture(mortenResponse).items.flatMap((item) => item.price),
  ...apiFixture(augmentResponse).crafting.flatMap((recipe) => recipe.cost),
  ...system.recipes.flatMap((recipe) => recipe.cost),
]
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it('declares a target for exactly every cost line kind', () => {
  expect(Object.keys(COST_LINE_TARGETS)).toEqual(API_COST_LINE_KINDS)
})

it('keeps an unknown kind as a plain captured label', () => {
  const captured = item.vendors[0].price[0]
  const line = toCostLine(
    { ...captured, kind: 'future_kind' } as unknown as ApiCostLine,
    '/v1/items',
  )
  const { container } = render(
    <CostLineList lines={resourceCostLines([line], { kind: 'vendor', slug: vendor.slug })} />,
  )
  expect(container.textContent).toBe(`${captured.quantity} × ${captured.name}`)
  expect(container.querySelector('.resources-hover-anchor')).toBeNull()
  expect(container.querySelector('.cost-line__name')?.children).toHaveLength(0)
})

it('keeps plain name cells as text whether or not the list has a resolved linked name', () => {
  const costs = item.vendors[0].price.map((line) => toCostLine(line as ApiCostLine, '/v1/items'))
  const { container, rerender } = render(
    <CostLineList lines={resourceCostLines(costs, { kind: 'vendor', slug: vendor.slug })} />,
  )
  const plain = costs.filter((line) => line.kind === 'ingredient')
  expect(plain.length).toBeGreaterThan(0)
  for (const line of plain) {
    const name = [...container.querySelectorAll('.cost-line__name')].find(
      (name) => name.textContent === line.name,
    )!
    expect(name.children).toHaveLength(0)
  }
  rerender(<CostLineList lines={resourceCostLines(costs, null)} />)
  expect(container.querySelector('.resources-hover-anchor')).toBeNull()
  for (const name of container.querySelectorAll('.cost-line__name'))
    expect(name.children).toHaveLength(0)
})

it.each(API_COST_LINE_KINDS)(
  'renders the captured %s name with its declared interaction',
  (kind) => {
    const line = lines.find((line) => line.kind === kind)!
    const { container } = render(
      <CostLineList
        lines={resourceCostLines([toCostLine(line as ApiCostLine, '/v1/items')], {
          kind: 'vendor',
          slug: vendor.slug,
        })}
      />,
    )
    expect(container.querySelector('.cost-line')).toHaveTextContent(
      `${line.quantity} × ${line.name}`,
    )
    expect(container.querySelectorAll('.resources-hover-anchor')).toHaveLength(
      ['item', 'item_list', 'item_rule'].includes(kind) ? 1 : 0,
    )
    if (kind === 'ingredient' || kind === 'vendor_currency')
      expect(container.querySelector('.cost-line__name')?.children).toHaveLength(0)
  },
)

for (const [variant, Card] of [
  ['pane', ItemDetailCard],
  ['hover', ItemHoverCard],
] as const) {
  it(`opens the captured item's list from its ${variant} price`, () => {
    vi.useFakeTimers()
    const client = new QueryClient()
    client.setQueryData(
      sourceDetailQueryOptions('vendor', vendor.slug).queryKey,
      toVendor(vendor as ApiVendorDetail),
    )
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected request'))
    const { container } = render(
      <QueryClientProvider client={client}>
        <HoverCardProvider>
          <Card item={toItem(item as ApiItemDetail)} />
        </HoverCardProvider>
      </QueryClientProvider>,
    )
    const capturedLine = item.vendors
      .flatMap((vendor) => vendor.price)
      .find((line) => line.kind === 'item_list')!
    const list = vendor.item_lists.find((list) => list.slug === capturedLine.slug)!
    const anchor = container.querySelector('.cost-line .resources-hover-anchor')!
    expect(anchor).toHaveTextContent(capturedLine.name)
    fireEvent.mouseEnter(anchor)
    act(() => vi.advanceTimersByTime(120))
    const card = screen.getByRole('dialog')
    expect(card.querySelector('.detail-card__name')).toHaveTextContent(list.name)
    expect(card.querySelector('.detail-card__fact')).toHaveTextContent(`Items${list.items.length}`)
    expect(card.querySelectorAll('.resources-hover-row')).toHaveLength(5)
    fireEvent.click(screen.getByRole('button', { name: `+${list.items.length - 5} more` }))
    expect(
      [...card.querySelectorAll('.resources-hover-row')].map((row) => row.textContent),
    ).toEqual(list.items.map((item) => item.name))
    expect(fetchSpy).not.toHaveBeenCalled()
  })
}

it.each(['item_list', 'item_rule'] as const)(
  'shows an unavailable card for an unserved %s slug',
  (kind) => {
    vi.useFakeTimers()
    const client = new QueryClient()
    const owner =
      kind === 'item_list'
        ? toVendor(vendor as ApiVendorDetail)
        : toCraftingSystem(system as ApiCraftingSystemDetail)
    client.setQueryData(sourceDetailQueryOptions(owner.kind, owner.slug).queryKey, owner)
    const captured = lines.find((line) => line.kind === kind)!
    const line = toCostLine(
      { ...captured, slug: slugFromPathSegment('unserved-definition')! } as ApiCostLine,
      '/v1/items',
    )
    render(
      <QueryClientProvider client={client}>
        <HoverCardProvider>
          <CostLineList
            lines={resourceCostLines([line], {
              kind: kind === 'item_list' ? 'vendor' : 'craftingSystem',
              slug: owner.slug,
            })}
          />
        </HoverCardProvider>
      </QueryClientProvider>,
    )
    fireEvent.mouseEnter(screen.getByText(line.name))
    act(() => vi.advanceTimersByTime(120))
    const card = screen.getByRole('dialog')
    expect(card).toHaveTextContent(
      kind === 'item_list' ? 'Item list unavailable' : 'Item rule unavailable',
    )
    expect(card.querySelector('.error-screen')).toBeNull()
  },
)
