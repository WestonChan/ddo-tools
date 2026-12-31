import { CARDLESS_REASONS, type CardReference } from './cardReferences'
import type { Slug } from '../../../../lib/api'
import type { Effect } from '../../queries/items'
import type { ItemEnhancementRow } from './structuredRows'
import { expect, expectTypeOf, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { ReferenceName } from './ReferenceName'
import { REFERENCE_CARDS, nameHoverCard } from './referenceCards'
import { render } from '../../../../test/renderWithQueryClient'

it('rejects markup in a header fact', () => {
  type Definition = NonNullable<ReturnType<typeof REFERENCE_CARDS.item.useCard>>
  type Fact = Definition['facts'][keyof Definition['facts']]
  expectTypeOf<React.JSX.Element>().not.toExtend<Fact>()
})

it('rejects every pair of enchantment identities', () => {
  type Enchantment = CardReference<'enchantment'>
  type BySlug = { kind: 'enchantment'; slug: Slug }
  type ByEffect = { kind: 'enchantment'; effect: Effect }
  type ByEnhancement = { kind: 'enchantment'; enhancement: ItemEnhancementRow }
  expectTypeOf<BySlug & ByEffect>().not.toExtend<Enchantment>()
  expectTypeOf<BySlug & ByEnhancement>().not.toExtend<Enchantment>()
  expectTypeOf<ByEffect & ByEnhancement>().not.toExtend<Enchantment>()
})

it('requires a card for each kind and a decision at each name', () => {
  const { item, ...withoutItem } = REFERENCE_CARDS
  // @ts-expect-error the registry must cover every kind
  const incomplete: typeof REFERENCE_CARDS = withoutItem
  // @ts-expect-error the name must declare its card or why it has none
  const unnamed = <ReferenceName hasInlineText>Item</ReferenceName>
  expect(item).toBeDefined()
  expect(incomplete).not.toHaveProperty('item')
  expect(unnamed.props).not.toHaveProperty('card')
})

it.each(Object.keys(CARDLESS_REASONS) as (keyof typeof CARDLESS_REASONS)[])(
  'leaves %s as bare searchable text',
  (cardless) => {
    const card = { cardless }
    expect(nameHoverCard(new QueryClient(), card)).toBeNull()
    const { container, unmount } = render(
      <ReferenceName card={card} hasInlineText>
        Origin
      </ReferenceName>,
    )
    expect(container.innerHTML).toBe('Origin')
    unmount()
  },
)

it.each([
  ['referenceCards', () => import('./referenceCards')],
  ['ReferenceName', () => import('./ReferenceName')],
  ['ResourceHoverCards', () => import('./ResourceHoverCards')],
  ['ItemDetailCard', () => import('./ItemDetailCard')],
  ['ItemAcceptanceCards', () => import('./ItemAcceptanceCards')],
  ['BonusDetailCard', () => import('./BonusDetailCard')],
  ['ResourceCostLineName', () => import('./ResourceCostLineName')],
  ['EffectList', () => import('./EffectList')],
  ['CostToCraft', () => import('./CostToCraft')],
] as const)('loads the card declarations with %s imported first', async (_, load) => {
  vi.resetModules()
  await load()
  const cards = await import('./referenceCards')
  expect(Object.keys(cards.REFERENCE_CARDS)).toEqual(Object.keys(REFERENCE_CARDS))
})
