import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { render } from '../../../../test/renderWithQueryClient'
import { galleryItemBySlug, gallerySlug } from '../../dev/galleryItems'
import { SourceRow } from './SourceRow'

afterEach(cleanup)

const prices = galleryItemBySlug(gallerySlug('mixed-costs')).sourcesBeyondQuests[0].price

it.each([0, 1, 2])('shows %i cost lines without a fold', (count) => {
  const { container } = render(
    <SourceRow title="Merchant" costs={prices.slice(0, count)} owner={null} />,
  )
  expect(container.querySelectorAll('.cost-line')).toHaveLength(count)
  expect(screen.queryByRole('button')).toBeNull()
})

it.each([3, 4])('folds %i cost lines until Show and folds them again with Hide', (count) => {
  const costs = prices.slice(0, count)
  const { container } = render(<SourceRow title="Merchant" costs={costs} owner={null} />)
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
