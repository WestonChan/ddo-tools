import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { apiFixture } from '../test/apiFixture'
import { CostLineList } from './CostLineList'
import vendorResponse from '../test/fixtures/vendor-morten-edgewright.json'
import type { ApiCostLine } from '../lib/api'

const vendor = apiFixture(vendorResponse)

afterEach(cleanup)

it('renders every captured Dragon Keeper cost on a separate plain line in order', () => {
  const price = vendor.items.find((item) => item.name === 'The Dragon Keeper')!
    .price as ApiCostLine[]
  const { container } = render(
    <CostLineList
      lines={price.map((cost, index) => ({ key: index, quantity: cost.quantity, name: cost.name }))}
    />,
  )
  expect(Array.from(container.querySelectorAll('.cost-line'), (line) => line.textContent)).toEqual(
    price.map((line) => `${line.quantity} × ${line.name}`),
  )
  expect(container.querySelector('a, button')).toBeNull()
  expect(container.querySelector('.cost-line-list--detail-lines')).toBeNull()
})

it('renders no element for an empty cost list', () => {
  const { container } = render(<CostLineList lines={[]} />)
  expect(container).toBeEmptyDOMElement()
})

it('fills only the name slot while keeping the captured quantity', () => {
  const cost = vendor.items[0].price[0] as ApiCostLine
  const { container } = render(
    <CostLineList
      lines={[{ key: cost.slug, quantity: cost.quantity, name: <strong>{cost.name}</strong> }]}
    />,
  )
  expect(container.querySelector('.cost-line')).toHaveTextContent(`${cost.quantity} × ${cost.name}`)
  expect(container.querySelector('strong')).toHaveTextContent(cost.name)
  expect(container.querySelector('.cost-line')?.children).toHaveLength(3)
  expect(container.querySelector('.cost-line__quantity')).toHaveTextContent(String(cost.quantity))
  expect(container.querySelector('.cost-line__separator')?.textContent).toBe(' × ')
  expect(container.querySelector('.cost-line__name')).toHaveTextContent(cost.name)
})
