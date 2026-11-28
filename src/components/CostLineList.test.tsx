import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { apiFixture } from '../test/apiFixture'
import { CostLineList } from './CostLineList'
import vendorResponse from '../test/fixtures/vendor-morten-edgewright.json'
import { createCostLine } from '../lib/costLine'
import type { ApiCostLine } from '../lib/api'

const vendor = apiFixture(vendorResponse)

afterEach(cleanup)

it('renders every captured Dragon Keeper cost on a separate plain line in order', () => {
  const price = vendor.items.find((item) => item.name === 'The Dragon Keeper')!
    .price as ApiCostLine[]
  const { container } = render(
    <CostLineList
      costs={price.map((cost) => createCostLine(cost.kind, cost.slug, cost.name, cost.quantity))}
    />,
  )
  expect(Array.from(container.children, (line) => line.textContent)).toEqual(
    price.map((line) => `${line.quantity} × ${line.name}`),
  )
  for (const line of price)
    expect(screen.getByText(`${line.quantity} × ${line.name}`)).toHaveClass('cost-line')
  expect(container.querySelector('a, button')).toBeNull()
})

it('renders no element for an empty cost list', () => {
  const { container } = render(<CostLineList costs={[]} />)
  expect(container).toBeEmptyDOMElement()
})

it('fills only the name slot while keeping the captured quantity', () => {
  const cost = vendor.items[0].price[0] as ApiCostLine
  const { container } = render(
    <CostLineList
      costs={[createCostLine(cost.kind, cost.slug, cost.name, cost.quantity)]}
      name={(line) => <strong>{line.name}</strong>}
    />,
  )
  expect(container.querySelector('.cost-line')).toHaveTextContent(`${cost.quantity} × ${cost.name}`)
  expect(container.querySelector('strong')).toHaveTextContent(cost.name)
})
