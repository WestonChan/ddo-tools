import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { render } from '../../../../test/renderWithQueryClient'
import { galleryItemBySlug, gallerySlug } from '../../dev/galleryItems'
import { resourceCostLines } from './resourceCostLines'
import { SourceRow } from './SourceRow'

afterEach(cleanup)

const prices = galleryItemBySlug(gallerySlug('mixed-costs')).sourcesBeyondQuests[0].price

it.each([0, 1, 2])('shows %i cost lines without a fold', (count) => {
  const { container } = render(
    <SourceRow
      title="Merchant"
      costAlternatives={[resourceCostLines(prices.slice(0, count), null)]}
    />,
  )
  expect(container.querySelectorAll('.cost-line')).toHaveLength(count)
  expect(screen.queryByRole('button')).toBeNull()
})

it.each([3, 4])('folds %i cost lines until Show and folds them again with Hide', (count) => {
  const costs = prices.slice(0, count)
  const { container } = render(
    <SourceRow title="Merchant" costAlternatives={[resourceCostLines(costs, null)]} />,
  )
  const toggle = screen.getByRole('button', { name: `${count} ingredients · Show` })
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(container.querySelector('.cost-line-list')).toBeNull()
  fireEvent.click(toggle)
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  expect(toggle).toHaveTextContent(`${count} ingredients · Hide`)
  expect([...container.querySelectorAll('.cost-line')].map((line) => line.textContent)).toEqual(
    costs.map((line) => `${line.quantity} × ${line.name}`),
  )
  fireEvent.click(toggle)
  expect(container.querySelector('.cost-line-list')).toBeNull()
})

it('folds alternatives by their total line count and separates their lists with or', () => {
  const alternatives = [prices.slice(0, 2), prices.slice(2)].map((lines) =>
    resourceCostLines(lines, null),
  )
  const { container } = render(<SourceRow title="Forge" costAlternatives={alternatives} />)
  expect(container.querySelector('.cost-line-list')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '4 ingredients · Show' }))
  expect(container.querySelectorAll('.cost-line-list')).toHaveLength(2)
  expect(screen.getByText('or', { exact: true })).toBeInTheDocument()
  expect([...container.querySelectorAll('.cost-line')].map((line) => line.textContent)).toEqual(
    prices.map((line) => `${line.quantity} × ${line.name}`),
  )
})

it('keeps an empty alternative visible beside one that lists a cost', () => {
  render(
    <SourceRow
      title="Forge"
      costAlternatives={[[], resourceCostLines(prices.slice(0, 1), null)]}
    />,
  )
  expect(screen.getByText('No cost listed')).toBeInTheDocument()
  expect(screen.getByText('or', { exact: true })).toBeInTheDocument()
})

it('keeps every alternative in the overlay while only the selected recipe is exposed', () => {
  const alternatives = [prices.slice(0, 2), prices.slice(1)].map((lines) =>
    resourceCostLines(lines, null),
  )
  const onSelect = vi.fn()
  const props = {
    title: 'Forge',
    costAlternatives: alternatives,
    canFoldCosts: false,
    costSelection: { labels: ['First recipe', 'Second recipe'], index: 0, onSelect },
  }
  const { container, rerender } = render(<SourceRow {...props} />)
  const overlay = container.querySelector('.resources-item-source-cost-options')!
  expect(overlay.querySelectorAll('.cost-line-list')).toHaveLength(2)
  expect(overlay.children[0]).not.toHaveAttribute('inert')
  expect(overlay.children[1]).toHaveAttribute('inert')
  expect(overlay.children[1]).toHaveAttribute('aria-hidden', 'true')
  fireEvent.change(screen.getByRole('combobox', { name: 'Recipe' }), { target: { value: '1' } })
  expect(onSelect).toHaveBeenCalledWith(1)
  expect(overlay.children[0]).toHaveAttribute('data-active', 'true')
  rerender(<SourceRow {...props} costSelection={{ ...props.costSelection, index: 1 }} />)
  expect(overlay.children[0]).toHaveAttribute('inert')
  expect(overlay.children[1]).not.toHaveAttribute('inert')
})
