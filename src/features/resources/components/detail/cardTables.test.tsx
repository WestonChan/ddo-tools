import { expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { StructuredDetailCard } from '../../../../components'
import { createCostLine } from '../../../../lib/costLine'
import { gallerySlug } from '../../dev/galleryItems'
import { type CardFacts, headerFacts } from './cardFacts'
import type { SectionTable } from './cardSections'
import { CardListRow } from './CardListRow'
import { CountsView } from './ResourceCardViews'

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
