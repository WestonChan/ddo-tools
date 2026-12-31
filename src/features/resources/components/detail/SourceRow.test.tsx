import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { render } from '../../../../test/renderWithQueryClient'
import { galleryItemBySlug, gallerySlug } from '../../dev/galleryItems'
import { resourceCostLines } from './resourceCostLines'
import { CardSearch, StructuredDetailCard } from '../../../../components'
import { searchText } from '../../../../lib/searchWords'
import { SourceRow } from './SourceRow'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const prices = galleryItemBySlug(gallerySlug('mixed-costs')).sourcesBeyondQuests[0].price

it.each([0, 1, 2])('shows %i cost lines without a fold', (count) => {
  const { container } = render(
    <SourceRow
      card={{ cardless: 'noServedDetail' }}
      name="Merchant"
      costLines={resourceCostLines(prices.slice(0, count), null)}
    />,
  )
  expect(container.querySelectorAll('.cost-line')).toHaveLength(count)
  expect(screen.queryByRole('button')).toBeNull()
})

it.each([3, 4])('folds %i cost lines until Show and folds them again with Show less', (count) => {
  const costs = prices.slice(0, count)
  const { container } = render(
    <SourceRow
      card={{ cardless: 'noServedDetail' }}
      name="Merchant"
      costLines={resourceCostLines(costs, null)}
    />,
  )
  const toggle = screen.getByRole('button', { name: `${count} ingredients Show` })
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(container.querySelector('.cost-line-list')).toBeNull()
  fireEvent.click(toggle)
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  expect(toggle).toHaveTextContent(`${count} ingredients Show less`)
  expect([...container.querySelectorAll('.cost-line')].map((line) => line.textContent)).toEqual(
    costs.map((line) => `${line.quantity} × ${line.name}`),
  )
  fireEvent.click(toggle)
  expect(container.querySelector('.cost-line-list')).toBeNull()
})

it('announces matching linked costs from the card search alone', () => {
  const words = searchText(prices[0].name).words
  const { container } = render(
    <CardSearch value={words}>
      <StructuredDetailCard
        variant="pane"
        name="Merchant"
        kicker="Vendor"
        facts={[]}
        sections={[]}
        cardFooter={
          <SourceRow
            card={{ cardless: 'noServedDetail' }}
            name="Merchant"
            costLines={resourceCostLines(prices, null)}
          />
        }
      />
    </CardSearch>,
  )
  fireEvent.click(screen.getByRole('button', { name: /ingredients Show, Matches your search/ }))
  expect(container.querySelector('.cost-line__name mark')).toBeVisible()
})

it('keeps an unpriced recipe in its own row', () => {
  render(
    <SourceRow
      card={{ cardless: 'noServedDetail' }}
      name="Forge"
      costLines={[]}
      noRecipeReason="No cost listed"
    />,
  )
  expect(screen.getByText('No cost listed')).toBeInTheDocument()
  expect(screen.queryByRole('button')).toBeNull()
})
