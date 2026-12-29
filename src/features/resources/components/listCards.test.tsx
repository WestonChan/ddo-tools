import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { HoverCardProvider } from '../../../components'
import { movePointerTo } from '../../../test/movePointerTo'
import { tapPinKey } from '../../../test/tapPinKey'
import { GalleryQueryClient } from '../dev/GalleryQueryClient'
import { GALLERY_AUGMENTS, GALLERY_CHOICE_SHAPES } from '../dev/galleryItems'
import { EFFECT_LINE_COLUMNS } from './detail/effectLineColumns'
import { EMPTY_SOCKET_PICKS } from './detail/socketPicks'
import { SocketPicker } from './detail/SocketPicker'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

type Place = 'first' | 'second' | 'hint' | 'plain' | 'space'
interface List {
  places: Record<Place, Element>
  search: HTMLElement
  key: () => 'first' | 'second'
}

function socketList(kind: 'augment' | 'option' = 'augment'): List {
  const choices =
    kind === 'augment'
      ? GALLERY_AUGMENTS.slice(0, 2).map((augment) => ({
          kind: 'augment' as const,
          augment,
        }))
      : GALLERY_CHOICE_SHAPES.flatMap(({ pick }) => {
          if (pick.kind !== 'option') return []
          const effects = pick.option.effects.map((effect) => ({
            ...effect,
            notes: GALLERY_AUGMENTS[0].effects[0].notes,
          }))
          return [{ ...pick, option: { ...pick.option, effects } }]
        })
  const anchorRef = createRef<HTMLButtonElement>()
  const { container } = render(
    <QueryClientProvider client={new GalleryQueryClient()}>
      <HoverCardProvider>
        <button ref={anchorRef}>Socket</button>
        <SocketPicker
          anchorRef={anchorRef}
          itemName="Gallery item"
          slotName="Slot"
          socketKey="socket-0"
          choiceKind={kind}
          fittedColumns={{
            layout: 'full',
            columns: EFFECT_LINE_COLUMNS,
            stackedColumns: [],
            widths: {},
          }}
          input={{
            kind: 'preview',
            picks: EMPTY_SOCKET_PICKS,
            choose: vi.fn(),
            chooseRecipe: vi.fn(),
            clear: vi.fn(),
            clearAll: vi.fn(),
          }}
          state={{ kind: 'ready', choices, total: choices.length }}
          searchQuery=""
          onSearchQueryChange={vi.fn()}
          onClose={vi.fn()}
        />
      </HoverCardProvider>
    </QueryClientProvider>,
  )
  const space = container.querySelector('.resources-socket-options')!
  const [first, second] = space.querySelectorAll('.resources-socket-choice')
  return {
    places: {
      first: first.querySelector('.resources-hover-anchor')!,
      second: second.querySelector('.resources-hover-anchor')!,
      hint: first.querySelector('[data-tip]')!,
      plain: first.querySelector('.resources-socket-choice__details')!,
      space,
    },
    search: container.querySelector('input')!,
    key: () => {
      const destination = document.activeElement === first ? 'second' : 'first'
      fireEvent.keyDown(document.activeElement!, {
        key: document.activeElement === first ? 'End' : 'ArrowDown',
      })
      expect(document.activeElement).toBe(destination === 'first' ? first : second)
      return destination
    },
  }
}

async function settle(): Promise<void> {
  await act(() => vi.advanceTimersByTimeAsync(350))
}

function expectPlace(place: Place | null, isPinned = false): void {
  const card = document.querySelector('[role="dialog"]')
  const hint = document.querySelector('[role="tooltip"]')
  if (place === 'hint') expect(hint).toBeInTheDocument()
  else expect(hint).toBeNull()
  if (place === 'first' || place === 'second') {
    expect(card).toHaveTextContent(GALLERY_AUGMENTS[place === 'first' ? 0 : 1].name)
    expect(card?.classList.contains('hover-card--pinned')).toBe(isPinned)
  } else expect(card).toBeNull()
}

const actions = ['move', 'key', 'wheel', 'arrive', 'escape', 'alt'] as const
type Action = (typeof actions)[number]
const pairs = actions.flatMap((first) =>
  actions.flatMap((second) => [false, true].map((shouldWait) => ({ first, second, shouldWait }))),
)

it.each(pairs)(
  'socket $first then $second with shouldWait=$shouldWait',
  async ({ first, second, shouldWait }) => {
    vi.useFakeTimers()
    const list = socketList()
    let owner: 'mouse' | 'keys' | null = null
    let pointed: Place | null = null
    let focused: Place | null = null
    let isPinned = false
    function current(): Place | null {
      return owner === 'mouse' ? pointed : owner === 'keys' ? focused : null
    }
    function actOn(action: Action, place: Place): void {
      const target = list.places[place]
      switch (action) {
        case 'key':
          focused = list.key()
          owner = 'keys'
          break
        case 'move':
          movePointerTo(target)
          pointed = place
          owner = 'mouse'
          break
        case 'wheel':
          fireEvent.wheel(target, { deltaY: 10 })
          pointed = place
          owner = 'mouse'
          break
        case 'arrive':
          fireEvent.pointerOver(target, { pointerType: 'mouse' })
          fireEvent.mouseOver(target)
          pointed = place
          break
        case 'escape':
          fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
          owner = null
          isPinned = false
          break
        case 'alt':
          tapPinKey(document.activeElement!)
          if (current() === 'first' || current() === 'second') isPinned = !isPinned
      }
    }
    if (first === 'escape') {
      actOn('move', 'second')
      await settle()
    }
    actOn(first, 'first')
    if (shouldWait) {
      await settle()
      expectPlace(current(), isPinned)
    }
    actOn(second, second === 'arrive' ? 'hint' : 'second')
    await settle()
    expectPlace(current(), isPinned)
  },
)

it.each([false, true])(
  'reaches a fixed name from an effect with shouldWait=%s',
  async (shouldWait) => {
    vi.useFakeTimers()
    const { places, search } = socketList('option')
    movePointerTo(places.first)
    if (shouldWait) {
      await settle()
      expect(document.querySelector('[role="dialog"]')).toHaveTextContent('Constitution')
    }
    fireEvent.keyDown(search, { key: 'ArrowUp' })
    expect(places.space.lastElementChild).toHaveFocus()
    await settle()
    expectPlace(null)
  },
)

it('clears the Bug hint on navigating to a fixed choice', async () => {
  vi.useFakeTimers()
  const { places, search } = socketList('option')
  fireEvent.mouseOver(places.hint)
  movePointerTo(places.hint)
  await settle()
  expectPlace('hint')
  fireEvent.keyDown(search, { key: 'ArrowUp' })
  await settle()
  expectPlace(null)
})

it('keeps the pinned destination through a wheel turn and a move over the note', async () => {
  vi.useFakeTimers()
  const list = socketList()
  list.key()
  await settle()
  tapPinKey(document.activeElement!)
  expectPlace('first', true)
  fireEvent.wheel(list.places.second)
  movePointerTo(list.places.hint)
  fireEvent.mouseOver(list.places.hint)
  await settle()
  expectPlace('first', true)
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  fireEvent.pointerOver(list.places.second, { pointerType: 'mouse' })
  await settle()
  expectPlace(null)
})

it('returns to the already focused choice on Home', async () => {
  vi.useFakeTimers()
  const list = socketList()
  list.key()
  movePointerTo(list.places.second)
  await settle()
  expectPlace('second')
  fireEvent.keyDown(document.activeElement!, { key: 'Home' })
  await settle()
  expectPlace('first')
})

it('pins the new destination during a swap', async () => {
  vi.useFakeTimers()
  const list = socketList()
  movePointerTo(list.places.second)
  await settle()
  expectPlace('second')
  list.key()
  tapPinKey(document.activeElement!)
  await settle()
  expectPlace('first', true)
})

it.each(['plain', 'space'] as const)(
  'yields the keyboard card to movement over %s',
  async (place) => {
    vi.useFakeTimers()
    const list = socketList()
    list.key()
    await settle()
    expectPlace('first')
    movePointerTo(list.places[place])
    await settle()
    expectPlace(null)
  },
)
