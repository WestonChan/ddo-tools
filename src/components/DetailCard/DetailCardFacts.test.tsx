import { createRef } from 'react'
import { SearchText } from '../SearchText'
import { CardSearch } from '../cardSearch'
import { AnchoredMenu } from '../AnchoredMenu'
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { StructuredDetailCard } from './DetailCard'

it('omits missing or blank facts and formats numbers including zero', () => {
  render(
    <StructuredDetailCard
      variant="hover"
      kicker="Quest"
      name="Quest"
      facts={[
        { label: 'Missing', value: null },
        { label: 'Blank', value: '   ' },
        { label: 'Zero', value: 0 },
        { label: 'Items', value: 1215 },
      ]}
      sections={[]}
    />,
  )
  const facts = screen
    .getAllByText(/Missing|Blank|Zero/)
    .map((label) => label.parentElement?.textContent)
  expect(facts).toEqual(['Zero0'])
  expect(screen.getByText('1,215')).toHaveClass('num')
  expect(screen.getByText('0')).toHaveClass('num')
})

it('omits the empty facts row', () => {
  const { container } = render(
    <StructuredDetailCard
      variant="pane"
      kicker="Quest"
      name="Quest"
      facts={[{ label: 'Pack', value: ' ' }]}
      sections={[]}
    />,
  )
  expect(container.querySelector('.detail-card__facts')).toBeNull()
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

it('keeps card search inside its card and outside nested cards and menus', () => {
  const definition = { kicker: 'Quest', name: 'Storm Ring', facts: [], sections: [] }
  const anchorRef = createRef<HTMLButtonElement>()
  const { container } = render(
    <CardSearch value={['storm']}>
      <StructuredDetailCard
        variant="pane"
        {...definition}
        cardFooter={
          <>
            <StructuredDetailCard variant="hover" {...definition} />
            <CardSearch value={['ring']}>
              <StructuredDetailCard variant="hover" {...definition} />
            </CardSearch>
            <button ref={anchorRef}>Open</button>
            <AnchoredMenu
              id="menu"
              label="Menu"
              placement="below"
              widthPx="anchor"
              anchorRef={anchorRef}
              onClose={() => {}}
            >
              <SearchText text={definition.name} />
            </AnchoredMenu>
          </>
        }
      />
    </CardSearch>,
  )
  expect(Array.from(container.querySelectorAll('mark'), (mark) => mark.textContent)).toEqual([
    'Storm',
    'Ring',
  ])
})
