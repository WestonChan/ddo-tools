import { fireEvent, render, screen } from '@testing-library/react'
import { expect, expectTypeOf, it, vi } from 'vitest'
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

it('keeps a heading that folds its section apart from a cut list', () => {
  expectTypeOf<
    Extract<DetailCardSectionDefinition<string>, { foldSummary: object }>['briefEntryLimit']
  >().toEqualTypeOf<undefined>()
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

it('gives the full view every entry, and the brief view the first ones and then the rest', () => {
  const entries = [
    { name: 'Accuracy', type: 'Competence', value: '+11' },
    { name: 'Armor Class', type: 'Natural Armor', value: '+9' },
    { name: 'Saving Throws', type: 'Resistance', value: '+9' },
  ]
  const fullView = vi.fn((props: { entries: readonly (typeof entries)[number][] }) => (
    <span>{props.entries.length}</span>
  ))
  const briefView = vi.fn((props: { entries: readonly (typeof entries)[number][] }) => (
    <span>{props.entries.length}</span>
  ))
  const section = detailCardSection({
    key: 'entries',
    heading: 'Enchantments',
    entries,
    FullView: fullView,
    BriefView: briefView,
    briefEntryLimit: 2,
  })
  const pane = render(
    <StructuredDetailCard
      variant="pane"
      kicker="Item"
      name="Item"
      facts={[]}
      sections={[section]}
    />,
  )
  expect(fullView.mock.calls[0][0].entries).toBe(entries)
  pane.unmount()
  render(
    <StructuredDetailCard
      variant="hover"
      kicker="Item"
      name="Item"
      facts={[]}
      sections={[section]}
    />,
  )
  expect(briefView.mock.calls[0][0].entries).toEqual(entries.slice(0, 2))
  fireEvent.click(screen.getByRole('button', { name: '+1 more' }))
  expect(briefView.mock.calls.map(([props]) => props.entries.length)).not.toContain(entries.length)
  expect(briefView.mock.lastCall?.[0].entries).toEqual(entries.slice(2))
})

it('keeps folds with their linked headings when sections share a table key', () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  const card = (names: string[]): JSX.Element => (
    <StructuredDetailCard
      variant="hover"
      kicker="Quest"
      name="Quest"
      facts={[]}
      sections={names.map((name) =>
        detailCardSection({
          key: 'offers',
          instanceKey: name,
          heading: <a href={`#${name}`}>{name}</a>,
          entries: [name + ' first', name + ' last'],
          FullView: TextRows,
          briefEntryLimit: 1,
        }),
      )}
    />
  )
  const { container, rerender } = render(card(['East', 'West']))
  fireEvent.click(screen.getAllByRole('button', { name: '+1 more' })[0])
  expect(screen.queryByText('West last')).toBeNull()
  rerender(card(['North', 'East', 'West']))
  expect(container.querySelectorAll('[data-section-key="offers"]')).toHaveLength(3)
  expect(screen.getByRole('link', { name: 'East' })).toBeInTheDocument()
  expect(screen.getByText('East last')).toBeInTheDocument()
  expect(screen.queryByText('North last')).toBeNull()
  fireEvent.click(screen.getAllByRole('button', { name: '+1 more' })[1])
  rerender(card(['West', 'East']))
  expect(screen.getByText('West last')).toBeInTheDocument()
  expect(screen.getByText('East last')).toBeInTheDocument()
  expect(errors).not.toHaveBeenCalled()
  errors.mockRestore()
})

it.each([
  { heading: 'Pieces', entryCount: 4, isFolded: true },
  { heading: undefined, entryCount: 4, isFolded: true },
  { heading: 'Pieces', entryCount: 3, isFolded: false },
])(
  'folds a hover section of $entryCount entries under $heading: $isFolded',
  ({ heading, entryCount, isFolded }) => {
    const entries = ['Helm', 'Cloak', 'Boots', 'Ring'].slice(0, entryCount)
    const { container } = render(
      <StructuredDetailCard
        variant="hover"
        kicker="Set"
        name="Set"
        facts={[]}
        sections={[
          detailCardSection({
            key: 'pieces',
            heading,
            entries,
            FullView: ({ entries }) => (
              <ul>
                {entries.map((entry) => (
                  <li key={entry}>{entry}</li>
                ))}
              </ul>
            ),
            briefEntryLimit: 3,
          }),
        ]}
      />,
    )
    const section = container.querySelector('[data-section-key="pieces"]')!
    expect(section.tagName).toBe(heading ? 'SECTION' : 'DIV')
    const shownEntries = (): (string | null)[] =>
      [...section.querySelectorAll('li')].map((entry) => entry.textContent)
    expect(shownEntries()).toEqual(entries.slice(0, 3))
    expect(screen.queryAllByRole('button')).toHaveLength(isFolded ? 1 : 0)
    if (!isFolded) return
    fireEvent.click(screen.getByRole('button', { name: '+1 more' }))
    expect(shownEntries()).toEqual(entries)
    fireEvent.click(screen.getByRole('button', { name: 'Show less' }))
    expect(shownEntries()).toEqual(entries.slice(0, 3))
  },
)
