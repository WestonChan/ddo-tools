import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { DetailMore } from './DetailMore'

it('reveals every remaining row and collapses them by pointer or keyboard', async () => {
  render(
    <DetailMore
      visibleCount={2}
      entries={['First', 'Second', 'Third', 'Fourth']}
      View={({ entries }) => (
        <>
          {entries.map((name) => (
            <div key={name}>{name}</div>
          ))}
        </>
      )}
    />,
  )
  expect(screen.queryByText('Third')).toBeNull()
  const toggle = screen.getByRole('button', { name: '+2 more' })
  fireEvent.click(toggle)
  expect(screen.getByText('Third')).toBeInTheDocument()
  expect(screen.getByText('Fourth')).toBeInTheDocument()
  expect(toggle).toHaveTextContent('Show less')
  toggle.focus()
  await userEvent.keyboard('{Enter}')
  expect(screen.queryByText('Third')).toBeNull()
  expect(toggle).toHaveTextContent('+2 more')
})
