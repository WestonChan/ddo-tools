import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { StructuredDetailCard } from './DetailCard'

it('shows a dash for missing or blank facts while preserving zero', () => {
  render(
    <StructuredDetailCard
      variant="hover"
      kicker="Quest"
      name="Quest"
      facts={[
        { label: 'Missing', value: null },
        { label: 'Blank', value: '   ' },
        { label: 'Zero', value: 0 },
      ]}
      sections={[]}
    />,
  )
  const facts = screen
    .getAllByText(/Missing|Blank|Zero/)
    .map((label) => label.parentElement?.textContent)
  expect(facts).toEqual(['Missing—', 'Blank—', 'Zero0'])
})

it('keeps the wiki icon in the pane alone even without a hover frame', () => {
  const definition = {
    kicker: 'Item',
    name: 'A ring',
    wikiLink: { pageName: 'A ring' },
    facts: [],
    sections: [],
  }
  const { rerender } = render(<StructuredDetailCard variant="pane" {...definition} />)
  expect(screen.getByRole('link')).toHaveAttribute('href', 'https://ddowiki.com/page/A_ring')
  rerender(<StructuredDetailCard variant="hover" {...definition} />)
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByRole('heading')).toHaveTextContent('A ring')
})
