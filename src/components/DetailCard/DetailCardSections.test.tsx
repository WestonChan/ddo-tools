import { fireEvent, render, screen } from '@testing-library/react'
import { expect, expectTypeOf, it } from 'vitest'
import type { JSX } from 'react'
import { namedByFacts } from '../../test/matchingFacts'
import { SeparatedFacts } from '../SeparatedFacts'
import { StructuredDetailCard } from './DetailCard'
import { detailCardSection, type DetailCardSectionDefinition } from './DetailCardSections'

function TextRows({ entries }: { entries: readonly string[] }): JSX.Element {
  return <div>{entries.join(', ')}</div>
}

it('requires a heading for a foldable section', () => {
  expectTypeOf<
    Extract<DetailCardSectionDefinition<string>, { foldSummary: object }>['heading']
  >().toEqualTypeOf<string>()
})

it('omits empty sections and keeps unheaded sections in the card order', () => {
  const { container } = render(
    <StructuredDetailCard
      variant="pane"
      kicker="Item"
      name="A test item"
      facts={[]}
      sections={[
        detailCardSection({ key: 'description', entries: ['First'], FullView: TextRows }),
        detailCardSection({ key: 'damage', heading: 'Damage', entries: [], FullView: TextRows }),
        detailCardSection({
          key: 'sources',
          heading: 'Sources',
          entries: ['Last'],
          FullView: TextRows,
        }),
      ]}
    />,
  )
  expect(screen.queryByRole('heading', { name: 'Damage' })).toBeNull()
  expect(
    [...container.querySelectorAll('.detail-card__section')].map((section) => section.textContent),
  ).toEqual(['First', 'SourcesLast'])
})

it('opens foldable headings by default and keeps their state when entries and summaries change', () => {
  const card = (entries: readonly string[]): JSX.Element => (
    <StructuredDetailCard
      variant="pane"
      kicker="Item"
      name="A test item"
      facts={[]}
      sections={[
        detailCardSection({
          key: 'cost',
          heading: 'Cost to craft',
          foldSummary: {
            open: `${entries.length} picks`,
            closed: <SeparatedFacts facts={[`${entries.length} picks`, '6 ingredients']} />,
          },
          entries,
          FullView: TextRows,
        }),
      ]}
    />
  )
  const { rerender } = render(card(['First', 'Second']))
  const toggle = screen.getByRole('button', { name: 'Cost to craft 2 picks' })
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByText('First, Second')).toBeVisible()
  expect(toggle.closest('h3')).not.toBeNull()
  fireEvent.click(toggle)
  expect(toggle).toHaveAccessibleName(namedByFacts('Cost to craft 2 picks', '6 ingredients'))
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByText('First, Second')).toBeNull()
  rerender(card(['Replacement']))
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(toggle).toHaveAccessibleName(namedByFacts('Cost to craft 1 picks', '6 ingredients'))
  fireEvent.click(toggle)
  expect(screen.getByText('Replacement')).toBeVisible()
  expect(toggle).toHaveAccessibleName('Cost to craft 1 picks')
})
