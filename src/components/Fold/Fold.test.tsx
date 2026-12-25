import { StrictMode, type JSX } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { Fold, foldedCountLabel } from './index'

afterEach(() => vi.restoreAllMocks())

function control(name: string | RegExp = /more|less|show/i): HTMLElement {
  return screen.getByRole('button', { name })
}

function ListFold(): JSX.Element {
  return (
    <Fold
      className="pieces"
      data-section-key="pieces"
      closedLabel={foldedCountLabel(2)}
      first={
        <div>
          <h3>Pieces</h3>
          <p>Helm</p>
        </div>
      }
      rest={<p>Boots</p>}
    />
  )
}

it('counts what is folded, and has no words when nothing is', () => {
  expect(foldedCountLabel(8)).toBe('+8 more')
  expect(foldedCountLabel(0)).toBeNull()
  expect(foldedCountLabel(-3)).toBeNull()
})

it('opens and closes from its line, which stands between first and rest', () => {
  render(<ListFold />)
  expect(screen.queryByText('Boots')).toBeNull()
  expect(control('+2 more')).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(control())
  expect(control('Show less')).toHaveAttribute('aria-expanded', 'true')
  const helm = screen.getByText('Helm')
  expect(helm.compareDocumentPosition(control())).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  expect(control().compareDocumentPosition(screen.getByText('Boots'))).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  )
  fireEvent.click(control())
  expect(screen.queryByText('Boots')).toBeNull()
  expect(control('+2 more')).toHaveAttribute('aria-expanded', 'false')
})

it('does nothing on a click anywhere else, closed or open', () => {
  render(<ListFold />)
  for (const text of ['Pieces', 'Helm']) {
    fireEvent.click(screen.getByText(text))
    expect(control(), text).toHaveAttribute('aria-expanded', 'false')
  }
  fireEvent.click(control())
  for (const text of ['Pieces', 'Helm', 'Boots']) {
    fireEvent.click(screen.getByText(text))
    expect(control(), text).toHaveAttribute('aria-expanded', 'true')
  }
})

it('leaves the object without a role, a tab stop or a key handler', async () => {
  const { container } = render(<ListFold />)
  const object = container.firstElementChild as HTMLElement
  expect(object).toHaveClass('pieces')
  expect(object).toHaveAttribute('data-section-key', 'pieces')
  expect(object).not.toHaveAttribute('role')
  expect(object).not.toHaveAttribute('tabindex')
  expect(within(object).getAllByRole('button')).toHaveLength(1)
  fireEvent.keyDown(screen.getByText('Helm'), { key: 'Enter' })
  expect(control()).toHaveAttribute('aria-expanded', 'false')
  await userEvent.tab()
  expect(control()).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  expect(control()).toHaveAttribute('aria-expanded', 'true')
  await userEvent.keyboard(' ')
  expect(control()).toHaveAttribute('aria-expanded', 'false')
  await userEvent.tab()
  expect(document.body).toHaveFocus()
})

it('draws the text beside the control inside the button', () => {
  render(<Fold closedLabel="Show" besideControl="7 ingredients" first="Vendor" rest="Price" />)
  expect(control('7 ingredients Show')).toBeInTheDocument()
  fireEvent.click(control())
  expect(control('7 ingredients Show less')).toBeInTheDocument()
})

it('shows everything and draws no line when nothing is folded', () => {
  const { container } = render(<Fold closedLabel={null} first={<p>First</p>} rest={<p>Rest</p>} />)
  expect(screen.queryByRole('button')).toBeNull()
  expect(container.firstElementChild).toHaveTextContent('FirstRest')
})

it('moves only the fold whose line is clicked', () => {
  render(
    <Fold
      closedLabel="+1 more"
      first={<Fold closedLabel="Show" first={<p>Price</p>} rest={<p>Ingredients</p>} />}
      rest={<p>Last source</p>}
    />,
  )
  fireEvent.click(control('Show'))
  expect(screen.getByText('Ingredients')).toBeInTheDocument()
  expect(screen.queryByText('Last source')).toBeNull()
  fireEvent.click(control('+1 more'))
  expect(screen.getByText('Last source')).toBeInTheDocument()
  fireEvent.click(screen.getAllByRole('button', { name: 'Show less' })[1])
  expect(screen.queryByText('Last source')).toBeNull()
  expect(screen.getByText('Ingredients')).toBeInTheDocument()
})

it('answers every quick click on its line', async () => {
  const user = userEvent.setup()
  render(<ListFold />)
  for (const isExpanded of [true, false, true, false, true]) {
    await user.click(control())
    expect(control()).toHaveAttribute('aria-expanded', String(isExpanded))
  }
})

it.each([
  { place: 'stayed at the top', openTop: 0, closedTop: -400, doesScroll: true },
  { place: 'had not left its place', openTop: 80, closedTop: 80, doesScroll: false },
  { place: 'comes down with a shorter card', openTop: 0, closedTop: 120, doesScroll: false },
])(
  'brings its line back on closing only if it moved up: $place',
  ({ openTop, closedTop, doesScroll }) => {
    render(<ListFold />)
    const line = control()
    const scrollIntoView = vi.fn()
    line.scrollIntoView = scrollIntoView
    vi.spyOn(line, 'getBoundingClientRect').mockImplementation(
      () =>
        new DOMRect(
          0,
          line.getAttribute('aria-expanded') === 'true' ? openTop : closedTop,
          200,
          26,
        ),
    )
    fireEvent.click(line)
    expect(scrollIntoView).not.toHaveBeenCalled()
    fireEvent.click(line)
    expect(scrollIntoView.mock.calls).toEqual(doesScroll ? [[{ block: 'nearest' }]] : [])
  },
)

it('lets a table draw the control inside itself, and refuses a table that does not', () => {
  const { unmount } = render(
    <StrictMode>
      <Fold closedLabel="+1 more">
        {({ isExpanded, control }) => (
          <ul>
            <li>First row</li>
            <li>{control}</li>
            {isExpanded && <li>Last row</li>}
          </ul>
        )}
      </Fold>
    </StrictMode>,
  )
  expect(screen.queryByText('Last row')).toBeNull()
  fireEvent.click(control())
  expect(screen.getByText('Last row')).toBeInTheDocument()
  unmount()
  render(
    <Fold closedLabel={null}>
      {({ isExpanded, control }) => (
        <ul>
          {control}
          {isExpanded && <li>Last row</li>}
        </ul>
      )}
    </Fold>,
  )
  expect(screen.getByText('Last row')).toBeInTheDocument()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => render(<Fold closedLabel="+1 more">{() => <p>No control</p>}</Fold>)).toThrow(
    'must draw its control',
  )
})
