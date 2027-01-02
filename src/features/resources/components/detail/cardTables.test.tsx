import { expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { ComponentProps, ReactNode } from 'react'
import { StructuredDetailCard } from '../../../../components'
import { createCostLine } from '../../../../lib/costLine'
import { gallerySlug } from '../../dev/galleryItems'
import { CARD_FACTS, type CardFacts, headerFacts } from './cardFacts'
import { REFERENCE_CARDS } from './referenceCards'
import { ReferencePaneCard, ReferenceHoverCard } from './ResourceCard'
import { CARD_SECTIONS, sharedViews, type SectionTable } from './cardSections'
import { CardListRow } from './CardListRow'
import { CountsView } from './ResourceCardViews'

it('keeps header facts and sections in reading order', () => {
  expect
    .soft(Object.keys(CARD_FACTS))
    .toEqual([
      'minimumLevel',
      'gearSlot',
      'slots',
      'level',
      'pack',
      'patron',
      'raid',
      'rare',
      'bonusType',
      'value',
      'tier',
      'family',
      'craftingSystem',
      'freeToPlay',
      'npc',
      'quest',
      'event',
      'location',
      'ingredients',
      'pieces',
      'bonusTiers',
      'items',
      'augments',
      'requires',
      'matches',
    ])
  expect
    .soft(Object.keys(CARD_SECTIONS))
    .toEqual([
      'description',
      'matched-alias',
      'verbose-name',
      'origin',
      'stats',
      'granted-stats',
      'enchantments',
      'enchantment-lines',
      'damage',
      'set-bonuses',
      'clickies',
      'quests',
      'accepted-items',
      'rule-conditions',
      'items',
      'augments',
      'vendor-offers',
      'recipes',
      'found-on',
      'sources',
      'source-location',
      'status',
      'cost-to-craft',
    ])
})

it.each([ReferencePaneCard, ReferenceHoverCard])(
  'uses table order for a reversed definition in %s',
  (Card) => {
    const definition = vi.spyOn(REFERENCE_CARDS.enchantment, 'useCard').mockReturnValue({
      kind: 'enchantment',
      name: 'Strength',
      facts: { value: '+3', bonusType: 'Insight' },
      sections: {
        'found-on': [{ label: 'Items', value: 1 }],
        'verbose-name': ['Insightful Strength'],
        'matched-alias': ['Strength'],
      },
    })
    try {
      const { container } = render(
        <Card reference={{ kind: 'enchantment', slug: gallerySlug('strength') }} />,
      )
      expect(
        Array.from(
          container.querySelectorAll('[data-card-piece="fact-label"]'),
          (node) => node.textContent,
        ),
      ).toEqual(['Type', 'Value'])
      expect(
        Array.from(container.querySelectorAll('[data-section-key]'), (node) =>
          node.getAttribute('data-section-key'),
        ),
      ).toEqual(['matched-alias', 'verbose-name', 'found-on'])
    } finally {
      definition.mockRestore()
    }
  },
)

it('requires strings in list names and prices and data in facts', () => {
  const line = createCostLine('ingredient', gallerySlug('dust'), 'Dust', 1)
  const card = { kind: 'item' as const, slug: gallerySlug('ring') }
  const label = <span>Dust</span>
  // @ts-expect-error A list row draws its own name.
  const row: ComponentProps<typeof CardListRow> = { card, name: label }
  const price: ComponentProps<typeof CardListRow> = {
    card,
    name: 'Ring',
    // @ts-expect-error A price line draws its own name.
    price: [{ ...line, name: label }],
  }
  // @ts-expect-error A list row always opens a card.
  const plain: ComponentProps<typeof CardListRow>['card'] = { cardless: 'noServedDetail' }
  // @ts-expect-error A header fact cannot supply its own view.
  const facts: CardFacts = { pack: label }
  expect([row.name, price.price?.[0].name, facts.pack]).toEqual([label, label, label])
  expect(plain).toEqual({ cardless: 'noServedDetail' })
})

it('requires data throughout the entries of both shared views', () => {
  type View<Entry> = (props: { entries: readonly Entry[] }) => null
  const nodes: View<ReactNode> = () => null
  const rows: View<{ price?: readonly { name: ReactNode }[] }> = () => null
  const callback: View<{ render: () => ReactNode }> = () => null
  const nested: View<{
    rows?: readonly { label: { draw?: (name: string) => ReactNode } }[]
  }> = () => null
  const action: View<{ onOpen?: (name: string) => void }> = () => null
  const unchecked: View<ReturnType<typeof JSON.parse>> = () => null
  const unspecified: View<{ value?: unknown }> = () => null
  const views = sharedViews({
    // @ts-expect-error An entry cannot be a React node.
    nodes: { FullView: nodes },
    // @ts-expect-error A brief view cannot hide a node in an optional list.
    rows: { FullView: CountsView, BriefView: rows },
    // @ts-expect-error A callback cannot return markup.
    callback: { FullView: callback },
    // @ts-expect-error A brief view cannot hide such a callback deeper in its rows.
    nested: { FullView: CountsView, BriefView: nested },
    action: { FullView: action },
    // @ts-expect-error An untyped entry could be markup.
    unchecked: { FullView: unchecked },
    // @ts-expect-error Unknown fields could be markup.
    unspecified: { FullView: unspecified },
  })
  expect(views.nodes.FullView).toBe(nodes)
})

it('allows components only on declared own-layout sections', () => {
  const component = { FullView: CountsView }
  // @ts-expect-error A shared key cannot take a component.
  const shared: SectionTable<'items'>['items'] = component
  // @ts-expect-error A new key defaults to shared views.
  const added: SectionTable<'extra'>['extra'] = component
  expect(shared).toBe(added)
})

it('shows zero and grouped numbers in header facts and Found on', () => {
  render(
    <>
      <StructuredDetailCard
        variant="hover"
        kicker="Item"
        name="Ring"
        facts={headerFacts({ minimumLevel: 0, items: 1215 })}
        sections={[]}
      />
      <CountsView
        entries={[
          { label: 'Items', value: 0 },
          { label: 'Augments', value: 1215 },
        ]}
      />
    </>,
  )
  for (const text of ['0', '1,215']) {
    const numbers = screen.getAllByText(text)
    expect(numbers).toHaveLength(2)
    for (const number of numbers) expect(number).toHaveClass('num')
  }
})
