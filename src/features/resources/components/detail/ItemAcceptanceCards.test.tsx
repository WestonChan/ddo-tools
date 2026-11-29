import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type {
  ApiCraftingSystemDetail,
  ApiItemDetail,
  ApiVendorDetail,
  Slug,
} from '../../../../lib/api'
import { HoverCardProvider } from '../../../../components'
import { render } from '../../../../test/renderWithQueryClient'
import { apiFixture } from '../../../../test/apiFixture'
import openapi from '../../../../lib/api/openapi/v1.json'
import vendorResponse from '../../queries/fixtures/vendor-steps-obliss.json'
import systemResponse from '../../queries/fixtures/crafting-system-stone-of-change.json'
import itemResponse from '../../queries/fixtures/item-shining-reliquary-longsword.json'
import { toItem } from '../../queries/items'
import { prefetchItemCard } from '../../queries/useItems'
import { toVendor, toCraftingSystem } from '../../queries/sources'
import {
  ItemListDetailCard,
  ItemListHoverCard,
  ItemRuleDetailCard,
  ItemRuleHoverCard,
} from './ItemAcceptanceCards'
import { ITEM_RULE_FACT_LABELS } from './itemRuleConditions'

const vendor = apiFixture(vendorResponse)
const system = apiFixture(systemResponse)
const item = apiFixture(itemResponse)
const lists = toVendor(vendor as ApiVendorDetail).itemLists
const rules = toCraftingSystem(system as ApiCraftingSystemDetail).itemRules
const navigate = vi.fn()

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }))
vi.mock('../../queries/useItems', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../queries/useItems')>()),
  prefetchItemCard: vi.fn().mockResolvedValue(undefined),
  isItemCardReady: () => true,
  useItem: (slug: Slug) => ({
    data: slug === item.slug ? toItem(item as ApiItemDetail) : undefined,
    isPending: false,
    error: null,
  }),
  useSets: () => [],
}))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.useRealTimers()
})

it('opens a captured list member in its item hover card', () => {
  vi.useFakeTimers()
  const list = lists.find((list) => list.items.some((member) => member.slug === item.slug))!
  render(
    <HoverCardProvider>
      <ItemListDetailCard list={list} />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button', { name: item.name }))
  act(() => vi.advanceTimersByTime(120))
  const card = screen.getByRole('dialog')
  expect(card).toHaveAttribute('data-kind', 'item')
  expect(card.querySelector('.detail-card__name')).toHaveTextContent(item.name)
  expect(prefetchItemCard).toHaveBeenCalledWith(expect.anything(), item.slug)
})

it('declares every fact in the captured rule condition schema', () => {
  expect(Object.keys(ITEM_RULE_FACT_LABELS)).toEqual(
    openapi.components.schemas.ItemRuleCondition.properties.fact.enum,
  )
})

for (const [variant, Card, shownCount] of [
  ['pane', ItemListDetailCard, Infinity],
  ['hover', ItemListHoverCard, 5],
] as const) {
  for (const [index, list] of lists.entries()) {
    it(`shows the captured members of ${list.slug} in ${variant}`, () => {
      const captured = vendor.item_lists[index]
      const onOpenItem = vi.fn()
      const { container } = render(<Card list={list} onOpenItem={onOpenItem} />)
      expect(screen.getByText('Item list')).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: captured.name })).toBeInTheDocument()
      expect(container.querySelector('.detail-card__fact')).toHaveTextContent(
        `Items${captured.items.length}`,
      )
      expect(screen.getByRole('heading', { name: 'Any of these items' })).toBeInTheDocument()
      expect(
        [...container.querySelectorAll('.resources-hover-row')].map((row) => row.textContent),
      ).toEqual(captured.items.slice(0, shownCount).map((item) => item.name))
      if (captured.items.length > shownCount) {
        fireEvent.click(
          screen.getByRole('button', { name: `+${captured.items.length - shownCount} more` }),
        )
        expect(
          [...container.querySelectorAll('.resources-hover-row')].map((row) => row.textContent),
        ).toEqual(captured.items.map((item) => item.name))
      }
      for (const item of captured.items) {
        fireEvent.click(screen.getByRole('button', { name: item.name }))
        expect(onOpenItem).toHaveBeenLastCalledWith(item.slug, item.name)
      }
    })
  }
}

const factLabels = new Map([
  ['category', 'Category'],
  ['equipment_slot', 'Slot'],
  ['item_type', 'Item type'],
])

for (const [variant, Card] of [
  ['pane', ItemRuleDetailCard],
  ['hover', ItemRuleHoverCard],
] as const) {
  for (const [index, rule] of rules.entries()) {
    it(`shows the captured facts and alternatives of ${rule.slug} in ${variant}`, () => {
      const captured = system.item_rules[index]
      const { container } = render(<Card rule={rule} />)
      expect(screen.getByText('Item rule')).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: captured.name })).toBeInTheDocument()
      expect(
        [...container.querySelectorAll('.detail-card__fact')].map((fact) => fact.textContent),
      ).toEqual([
        ...(captured.requirement === null ? [] : [`Requires${captured.requirement}`]),
        `Matches${captured.item_count.toLocaleString('en-US')} items`,
      ])
      const hasUnrestrictedAlternative = captured.alternatives.some(
        (alternative) => alternative.conditions.length === 0,
      )
      expect(
        screen.getByRole('heading', {
          name: hasUnrestrictedAlternative ? 'Accepts' : 'Any item that is',
        }),
      ).toBeInTheDocument()
      const alternatives = captured.alternatives.map((alternative, index) => {
        const conditions = alternative.conditions.map(({ fact, values }) => {
          const joined =
            values.length < 2 ? values[0] : `${values.slice(0, -1).join(', ')} or ${values.at(-1)}`
          return `${factLabels.get(fact)}: ${joined}`
        })
        return `${index === 0 ? '' : 'or '}${conditions.length === 0 ? 'Any item' : conditions.join(' and ')}`
      })
      expect(
        [...container.querySelectorAll('.resources-hover-row')].map((row) => row.textContent),
      ).toEqual(hasUnrestrictedAlternative ? ['Any item'] : alternatives)
    })
  }

  it(`shows one unrestricted acceptance row beside a conditioned alternative in ${variant}`, () => {
    const rule = rules.find((rule) =>
      rule.alternatives.some((alternative) => alternative.conditions.length > 0),
    )!
    const { container } = render(
      <Card rule={{ ...rule, alternatives: [...rule.alternatives, { conditions: [] }] }} />,
    )
    expect(screen.getByRole('heading', { name: 'Accepts' })).toBeInTheDocument()
    expect(
      [...container.querySelectorAll('.resources-hover-row')].map((row) => row.textContent),
    ).toEqual(['Any item'])
  })

  it(`preserves an unknown rule fact and joins conditions in ${variant}`, () => {
    const captured = system.item_rules.find((rule) =>
      rule.alternatives.some((alternative) => alternative.conditions.length > 0),
    )!
    const condition = captured.alternatives.flatMap((alternative) => alternative.conditions)[0]
    const rule = {
      ...rules.find((rule) => rule.slug === captured.slug)!,
      alternatives: [{ conditions: [condition, { ...condition, fact: 'future_fact' }] }],
    }
    const { container } = render(<Card rule={rule} />)
    expect(container.querySelector('.resources-hover-row')).toHaveTextContent(
      `${factLabels.get(condition.fact)}: ${condition.values.join(' or ')} and future_fact: ${condition.values.join(' or ')}`,
    )
  })
}
