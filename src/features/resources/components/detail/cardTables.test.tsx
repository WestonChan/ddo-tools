import { expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { StructuredDetailCard } from '../../../../components'
import { createCostLine } from '../../../../lib/costLine'
import { gallerySlug } from '../../dev/galleryItems'
import { CARD_FACTS, type CardFacts, headerFacts } from './cardFacts'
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
      'location',
      'ingredients',
      'pieces',
      'bonusTiers',
      'items',
      'requires',
      'matches',
    ])
})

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
  // @ts-expect-error A header fact cannot supply its own view.
  const facts: CardFacts = { pack: label }
  expect([row.name, price.price?.[0].name, facts.pack]).toEqual([label, label, label])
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
