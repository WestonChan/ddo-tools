import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { render } from '../../../test/renderWithQueryClient'
import rings from '../queries/fixtures/items-match-adversion-set-tier.json'
import { resourceListVisitStore, setResourceListState } from '../resourceListState'
import { ItemPicker } from './ItemPicker'

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))

const store = resourceListVisitStore('items')
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function openPicker(page = Promise.resolve(Response.json(rings))): void {
  vi.spyOn(globalThis, 'fetch').mockReturnValue(page)
  setResourceListState('items', { scrollTop: 170 })
  render(<ItemPicker category="items" selectedItemSlug={null} activeSearchQuery="" />)
}

async function loadedList(): Promise<HTMLElement> {
  const row = await screen.findByRole('row', { name: new RegExp(rings.items[0].name) })
  return row.closest<HTMLElement>('.ledger-body')!
}

it('moves the mounted list to a place set outside the picker', async () => {
  openPicker()
  const body = await loadedList()
  expect(body.scrollTop).toBe(170)
  act(() => store.setScrollTop(42))
  expect(body.scrollTop).toBe(42)
})

it('uses the latest place when the first page arrives', async () => {
  let deliver!: (page: Response) => void
  openPicker(
    new Promise<Response>((resolve) => {
      deliver = resolve
    }),
  )
  expect(document.querySelector('.ledger-body')).toBeNull()
  act(() => store.setScrollTop(0))
  deliver(Response.json(rings))
  expect((await loadedList()).scrollTop).toBe(0)
})

it('records successive reader scrolls without writing the position back to the list', async () => {
  openPicker()
  const body = await loadedList()
  const setPosition = vi.spyOn(body, 'scrollTop', 'set')
  for (const position of [200, 275]) {
    body.scrollTop = position
    setPosition.mockClear()
    fireEvent.scroll(body)
    expect(store.snapshot().scrollTop).toBe(position)
    expect(setPosition).not.toHaveBeenCalled()
  }
})
