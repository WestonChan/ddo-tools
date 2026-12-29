import * as reader from '../../../../lib/searchWords'
import { itemSlots, toItem, toAugmentSummary, toSlotOption } from '../../queries/items'
import { useSocketPreview } from '../../hooks/useSocketPreview'
import { useRef, type JSX } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { render } from '../../../../test/renderWithQueryClient'
import { tapPinKey } from '../../../../test/tapPinKey'
import { HoverCardProvider, factsAsPlainText } from '../../../../components'
import { apiFixture } from '../../../../test/apiFixture'
import {
  API_NETWORK_ERROR,
  ApiError,
  type ApiItemDetail,
  type ApiAugment,
} from '../../../../lib/api'

import {
  galleryItemBySlug,
  gallerySlug,
  GALLERY_FILLED_SOCKET_PICKS,
  GALLERY_AUGMENTS,
  GALLERY_CHOICE_SHAPES,
  GALLERY_CHOICE_SHAPES_ITEM,
} from '../../dev/galleryItems'
import { QueryClientProvider } from '@tanstack/react-query'
import { GalleryQueryClient } from '../../dev/GalleryQueryClient'
import { ItemDetailCard, ItemHoverCard } from './ItemDetailCard'
import { searchText } from '../../../../lib/searchWords'
import { isChoiceLine } from './effectRows'
import { EFFECT_LINE_COLUMNS } from './effectLineColumns'
import collectiveResponse from '../../queries/fixtures/item-legendary-collective-sight.json'
import strengthResponse from '../../queries/fixtures/augments-picker-blue-strength.json'
import { SocketPicker, type SocketPickerProps } from './SocketPicker'
import type { SocketChoice } from '../../queries/socketChoices'
import type { ApiOptionRow } from '../../../../lib/api'
import sonic from '../../queries/fixtures/options-vaults-blasting-chime-sonic.json'
import { EMPTY_SOCKET_PICKS } from './socketPicks'
import { slotName } from './slotName'
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }))

afterEach(() => {
  vi.useRealTimers()
  cleanup()
  vi.restoreAllMocks()
})
const item = toItem(apiFixture(collectiveResponse) as ApiItemDetail)
const fixedSocket = itemSlots(item).find((socket) => socket.options.length > 0)!
const colorSocket = itemSlots(item).find((socket) => socket.kind === 'augment_socket')!
const fixedChoices: SocketChoice[] = fixedSocket.options.map((option, position) => ({
  kind: 'option',
  position,
  option,
}))
const strengthChoices: SocketChoice[] = strengthResponse.augments.map((augment) => ({
  kind: 'augment',
  augment: toAugmentSummary(apiFixture(augment) as ApiAugment),
}))
function Picker(props: Omit<SocketPickerProps, 'anchorRef'>): JSX.Element {
  const anchorRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button ref={anchorRef}>Socket row</button>
      <SocketPicker {...props} anchorRef={anchorRef} />
    </>
  )
}
function pickerProps(): Omit<SocketPickerProps, 'anchorRef'> {
  return {
    itemName: item.name,
    fittedColumns: { layout: 'full', columns: EFFECT_LINE_COLUMNS, stackedColumns: [], widths: {} },
    slotName: slotName(fixedSocket),
    socketKey: `socket-${fixedSocket.sortOrder}`,
    choiceKind: 'option',
    input: {
      kind: 'preview',
      picks: EMPTY_SOCKET_PICKS,
      choose: vi.fn(),
      chooseRecipe: vi.fn(),
      clear: vi.fn(),
      clearAll: vi.fn(),
    },
    state: { kind: 'ready', choices: fixedChoices, total: fixedChoices.length },
    searchQuery: '',
    onSearchQueryChange: vi.fn(),
    onClose: vi.fn(),
  }
}
it('chooses through the input and keeps narrowed picks as pressed without menu chrome', async () => {
  const props = pickerProps()
  const { rerender } = render(<Picker {...props} />)
  expect(screen.getByRole('group', { name: `${slotName(fixedSocket)} choices` })).toBeVisible()
  expect(screen.queryByText(slotName(fixedSocket))).toBeNull()
  expect(screen.queryByText(`${fixedChoices.length} choices`)).toBeNull()
  expect(screen.getByRole('searchbox')).toBeVisible()
  const pick = { ...fixedChoices[0], recipePosition: 0 }
  if (pick.kind !== 'option') throw new Error('Expected a fixed option')
  const choice = screen.getByRole('button', {
    name: new RegExp(pick.option.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
  })
  expect(choice).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(choice)
  expect(props.input.choose).toHaveBeenCalledWith(props.socketKey, pick)
  expect(props.onClose).toHaveBeenCalledOnce()
  expect(choice).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('button', { name: 'Socket row' })).toHaveFocus()
  rerender(
    <Picker {...props} input={{ ...props.input, picks: new Map([[props.socketKey, pick]]) }} />,
  )
  expect(choice).toHaveAttribute('aria-pressed', 'true')
  expect(choice).toHaveClass('anchored-menu-row--selected')
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
  rerender(
    <Picker
      {...props}
      searchQuery="other"
      state={{ kind: 'ready', choices: [], total: 0 }}
      input={{ ...props.input, picks: new Map([[props.socketKey, pick]]) }}
    />,
  )
  expect(screen.getByRole('button', { pressed: true })).toHaveTextContent(pick.option.name)
  expect(screen.getByRole('status')).toHaveTextContent('Nothing matches')
})

it('lists a choice’s minimum level beside its name, and its bonus type only on its lines', () => {
  render(
    <Picker
      {...pickerProps()}
      choiceKind="augment"
      state={{ kind: 'ready', choices: strengthChoices, total: strengthChoices.length }}
    />,
  )
  const headings = document.querySelectorAll<HTMLElement>('.resources-socket-choice__name')
  expect(headings).toHaveLength(strengthResponse.augments.length)
  const levels = strengthResponse.augments.map(({ min_level }) => min_level)
  expect(levels).toContain(null)
  expect(levels.some((level) => level !== null)).toBe(true)
  strengthResponse.augments.forEach(({ name, min_level: minimumLevel }, index) => {
    const level = minimumLevel === null ? null : `ML ${minimumLevel}`
    const heading = headings[index]
    expect(heading.textContent).toBe(factsAsPlainText([name, level]))
    expect(heading.querySelector('.separated-facts')).toBeNull()
    expect(heading.querySelectorAll('.hidden-comma')).toHaveLength(level ? 1 : 0)
  })
})
it('shows a line’s note in the list without a second tab stop inside the choice', () => {
  const augment = GALLERY_AUGMENTS[0]
  expect(augment.effects[0].notes).toHaveLength(1)
  render(
    <Picker
      {...pickerProps()}
      choiceKind="augment"
      state={{ kind: 'ready', choices: [{ kind: 'augment', augment }], total: 1 }}
    />,
  )
  const choice = document.querySelector('.resources-socket-choice')!
  expect(choice.querySelector('.resources-note-marker')).toHaveTextContent('Bug')
  expect(choice.querySelector('[tabindex]')).toBeNull()
})
it('uses the served evidence for word marks in the picker', () => {
  const choices = sonic.options.map((row) => ({
    kind: 'option' as const,
    position: row.position,
    option: toSlotOption(apiFixture(row) as ApiOptionRow, '/options', ''),
  }))
  const props = pickerProps()
  const { container, rerender } = render(
    <Picker {...props} state={{ kind: 'ready', choices, total: choices.length }} />,
  )
  expect(container.querySelectorAll('.resources-socket-choice:has(mark)')).toHaveLength(
    sonic.options.filter((row) => row.matched.effects.length || row.matched.set_tiers.length)
      .length,
  )
  rerender(<Picker {...props} />)
  expect(container.querySelector('.resources-socket-choice:has(mark)')).toBeNull()
})
it('does not read choice lines again until the debounced words change', () => {
  const props = pickerProps()
  const words = ['constitution']
  const { rerender } = render(<Picker {...props} words={words} searchQuery="constitution" />)
  const readings = vi.spyOn(reader, 'searchText')
  rerender(<Picker {...props} words={words} searchQuery="constitutions" />)
  expect(readings).not.toHaveBeenCalled()
  rerender(<Picker {...props} words={['strength']} searchQuery="strength" />)
  expect(readings).toHaveBeenCalled()
})

it('searches augments without a Remove button and returns focus on Escape', async () => {
  const props = pickerProps()
  props.slotName = slotName(colorSocket)
  props.choiceKind = 'augment'
  props.socketKey = `socket-${colorSocket.sortOrder}`
  props.state = { kind: 'ready', choices: strengthChoices, total: strengthChoices.length }
  props.input.picks = new Map([[props.socketKey, { ...strengthChoices[0], recipePosition: 0 }]])
  render(<Picker {...props} />)
  const search = screen.getByRole('searchbox')
  fireEvent.change(search, { target: { value: 'Strength' } })
  expect(props.onSearchQueryChange).toHaveBeenCalledWith('Strength')
  expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
  expect(search).toHaveFocus()
  await userEvent.keyboard('{ArrowUp}')
  expect(screen.getAllByRole('button', { pressed: false }).at(-1)).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(props.onClose).toHaveBeenCalledOnce())
  expect(screen.getByRole('button', { name: 'Socket row' })).toHaveFocus()
})
it('shows loading, retry, and the distinct unfiltered and searched empty states', async () => {
  const props = pickerProps()
  const { rerender } = render(<Picker {...props} state={{ kind: 'loading' }} />)
  expect(screen.getByRole('status')).toHaveTextContent('Loading choices')
  const retry = vi.fn()
  rerender(
    <Picker
      {...props}
      state={{
        kind: 'failed',
        error: new ApiError(API_NETWORK_ERROR, 0, 'Failed to fetch'),
        path: '/v1/augments',
        retry,
      }}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
  expect(retry).toHaveBeenCalledOnce()
  rerender(<Picker {...props} state={{ kind: 'ready', choices: [], total: 0 }} />)
  expect(screen.getByText('No choices served')).toBeVisible()
  rerender(
    <Picker
      {...props}
      choiceKind="augment"
      searchQuery="Not found"
      state={{ kind: 'ready', choices: [], total: 0 }}
    />,
  )
  expect(screen.getByText('Nothing matches that filter.')).toBeVisible()
})
async function afterCardDelay(): Promise<void> {
  await act(() => vi.advanceTimersByTimeAsync(260))
}

function choiceName(choice: Element): Element {
  return choice.querySelector('.resources-choice-heading .resources-hover-anchor')!
}

function moveTo(element: Element, clientY: number, pointerType = 'mouse'): void {
  fireEvent.pointerMove(element, { pointerType, clientX: 10, clientY })
}

it.each(GALLERY_CHOICE_SHAPES)(
  'Which card opens for each part of $shape agrees with the picked row in pane and hover',
  async ({ socketKey, pick }) => {
    vi.useFakeTimers()
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Unseeded card'))
    const socketPicks = { kind: 'readonly', picks: new Map([[socketKey, pick]]) } as const
    const { container } = render(
      <QueryClientProvider client={new GalleryQueryClient()}>
        <HoverCardProvider>
          <div data-card="">
            <ItemDetailCard item={GALLERY_CHOICE_SHAPES_ITEM} socketPicks={socketPicks} />
          </div>
          <div data-card="">
            <ItemHoverCard item={GALLERY_CHOICE_SHAPES_ITEM} socketPicks={socketPicks} />
          </div>
          <Picker
            {...pickerProps()}
            itemName={GALLERY_CHOICE_SHAPES_ITEM.name}
            socketKey={socketKey}
            choiceKind={pick.kind}
            state={{ kind: 'ready', choices: [pick], total: 1 }}
          />
        </HoverCardProvider>
      </QueryClientProvider>,
    )
    const choice = container.querySelector('.resources-socket-choice')!
    let y = 0
    for (const space of [
      choice,
      ...choice.querySelectorAll(
        '.resources-socket-choice__details, .resources-effect-type, .resources-effect-value, .resources-effect-line, .resources-socket-choice__name',
      ),
    ]) {
      moveTo(space, ++y)
      await afterCardDelay()
      expect(screen.queryByRole('dialog')).toBeNull()
    }
    function shownCard(): { kind: string | undefined; title: string | null | undefined } | null {
      const card = screen.queryByRole('dialog')
      if (!card) return null
      expect(card.querySelector('.status-notice')).toBeNull()
      const title = card.querySelector('.detail-card__name')?.textContent
      expect(title).toBeTruthy()
      return { kind: card.dataset.kind, title }
    }
    for (const card of container.querySelectorAll('[data-card]')) {
      const rows = card.querySelectorAll(
        `[data-row-key="${socketKey}"], [data-row-key^="${socketKey}/effect-"], [data-row-key^="${socketKey}/set-"]`,
      )
      expect(rows.length).toBe(choice.children.length)
      for (const [index, row] of [...rows].entries()) {
        const name = row.querySelector('[data-toggles-card]') ?? row
        fireEvent.mouseOver(name)
        await afterCardDelay()
        const expected = shownCard()
        expect(expected === null).toBe(index === 0 && pick.kind === 'option')
        fireEvent.mouseOut(name)
        expect(screen.queryByRole('dialog')).toBeNull()
        const part = choice.children[index]
        const link = part.querySelector('.resources-hover-anchor')
        expect(Boolean(link)).toBe(expected !== null)
        expect(part.querySelector('[data-toggles-card]')).toBeNull()
        moveTo(link ?? part.querySelector('.resources-choice-heading')!, ++y)
        await afterCardDelay()
        expect(shownCard()).toEqual(expected)
        if (link) fireEvent.pointerLeave(link, { pointerType: 'mouse' })
        expect(screen.queryByRole('dialog')).toBeNull()
      }
    }
    expect(fetch).not.toHaveBeenCalled()
  },
)

function augmentPicker(): {
  props: ReturnType<typeof pickerProps>
  choices: Extract<SocketChoice, { kind: 'augment' }>[]
  search: HTMLElement
  first: HTMLButtonElement
  last: HTMLButtonElement
  refresh: () => void
} {
  vi.useFakeTimers()
  const props = pickerProps()
  const choices = GALLERY_AUGMENTS.slice(0, 2).map((augment) => ({
    kind: 'augment' as const,
    augment,
  }))
  props.choiceKind = 'augment'
  props.state = { kind: 'ready', choices, total: choices.length }
  const client = new GalleryQueryClient()
  const view = (): JSX.Element => (
    <QueryClientProvider client={client}>
      <HoverCardProvider>
        <Picker {...props} />
      </HoverCardProvider>
    </QueryClientProvider>
  )
  const { container, rerender } = render(view())
  const [first, last] = container.querySelectorAll<HTMLButtonElement>('.resources-socket-choice')
  return {
    props,
    choices,
    search: screen.getByRole('searchbox'),
    first,
    last,
    refresh: () => rerender(view()),
  }
}

it.each(['Escape', 'pointer exit after releasing', 'Shift+Tab after releasing'])(
  'opens the same choice on the next mouse move after %s',
  async (exit) => {
    const { first, choices, search } = augmentPicker()
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    await afterCardDelay()
    const card = screen.getByRole('dialog')
    expect(card).toHaveTextContent(choices[0].augment.name)
    if (exit === 'Escape') fireEvent.keyDown(first, { key: 'Escape' })
    else {
      tapPinKey(first)
      expect(card).toHaveFocus()
      tapPinKey(card)
      expect(first).toHaveFocus()
      expect(card).toHaveClass('hover-card--released')
      if (exit === 'Shift+Tab after releasing') {
        vi.useRealTimers()
        await userEvent.tab({ shift: true })
        expect(search).toHaveFocus()
        vi.useFakeTimers()
      } else fireEvent.pointerLeave(choiceName(first), { pointerType: 'mouse' })
    }
    expect(screen.queryByRole('dialog')).toBeNull()
    for (const y of [1, 2]) {
      moveTo(choiceName(first), y)
      await afterCardDelay()
      expect(screen.getByRole('dialog')).toHaveTextContent(choices[0].augment.name)
      fireEvent.pointerLeave(choiceName(first), { pointerType: 'mouse' })
      expect(screen.queryByRole('dialog')).toBeNull()
    }
  },
)

it.each(['return', 'leave', 'search', 'remove choice'])(
  'clears the previous card when crossing a note quickly to %s',
  async (action) => {
    const { first, last, props, choices, refresh, search } = augmentPicker()
    const line = first.querySelector('.resources-effect-line .resources-hover-anchor')!
    const mark = line.querySelector('.resources-note-marker')!
    moveTo(line, 1)
    await afterCardDelay()
    const title = screen.getByRole('dialog').querySelector('.detail-card__name')!.textContent!
    fireEvent.mouseOver(mark, { relatedTarget: line })
    moveTo(mark, 2)
    fireEvent.mouseOut(mark, { relatedTarget: action === 'return' ? line : search })
    if (action === 'leave') fireEvent.pointerLeave(line, { pointerType: 'mouse' })
    if (action === 'search') fireEvent.change(search, { target: { value: 'Blue' } })
    if (action === 'remove choice') {
      props.state = { kind: 'ready', choices: [choices[1]], total: 1 }
      refresh()
      expect(first).not.toBeInTheDocument()
    }
    await afterCardDelay()
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    moveTo(action === 'return' ? line : choiceName(last), 3)
    await afterCardDelay()
    expect(screen.getByRole('dialog')).toHaveTextContent(
      action === 'return' ? title : choices[1].augment.name,
    )
  },
)

function openFilledSocket(): {
  container: HTMLElement
  row: Element
  search: HTMLElement
  first: HTMLButtonElement
} {
  vi.useFakeTimers()
  function Preview(): JSX.Element {
    const input = useSocketPreview(GALLERY_FILLED_SOCKET_PICKS)
    return (
      <ItemDetailCard item={galleryItemBySlug(gallerySlug('filled-sockets'))} socketPicks={input} />
    )
  }
  const { container } = render(
    <QueryClientProvider client={new GalleryQueryClient()}>
      <HoverCardProvider>
        <Preview />
      </HoverCardProvider>
    </QueryClientProvider>,
  )
  const row = container.querySelector('[data-row-key="socket-0"]')!
  fireEvent.click(row)
  const search = screen.getByRole('searchbox')
  const first = container.querySelector<HTMLButtonElement>('.resources-socket-choice')!
  expect(search).toHaveFocus()
  return { container, row, search, first }
}

it.each(['filtering', 'Escape', 'picking during the delay'])(
  'removes the note without mouseout on %s',
  async (action) => {
    const { row, search, first } = openFilledSocket()
    const mark = first.querySelector('.resources-effect-line .resources-note-marker')!
    fireEvent.mouseOver(mark)
    if (action === 'picking during the delay') {
      fireEvent.click(mark)
      expect(row).toHaveTextContent(GALLERY_AUGMENTS[0].name)
    } else {
      await afterCardDelay()
      expect(screen.getByRole('tooltip')).toHaveTextContent('observed skill bonus')
      if (action === 'Escape') fireEvent.keyDown(search, { key: 'Escape' })
      else {
        vi.useRealTimers()
        fireEvent.change(search, { target: { value: 'Warding' } })
        await waitFor(() => expect(mark).not.toBeInTheDocument())
        vi.useFakeTimers()
      }
    }
    expect(mark).not.toBeInTheDocument()
    if (action === 'filtering') expect(search).toHaveFocus()
    else expect(search).not.toBeInTheDocument()
    await afterCardDelay()
    expect(screen.queryByRole('tooltip')).toBeNull()
  },
)

it('clears the card on picking and accepts a mouse move on reopening the picked slot', async () => {
  const { container, row, search, first } = openFilledSocket()
  fireEvent.keyDown(search, { key: 'ArrowDown' })
  await afterCardDelay()
  expect(first).toHaveFocus()
  expect(screen.getByRole('dialog')).toHaveTextContent(GALLERY_AUGMENTS[0].name)
  fireEvent.keyDown(first, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  moveTo(choiceName(first), 1)
  await afterCardDelay()
  expect(screen.getByRole('dialog')).toHaveTextContent(GALLERY_AUGMENTS[0].name)
  fireEvent.click(first)
  expect(row).toHaveTextContent(GALLERY_AUGMENTS[0].name)
  expect(search).not.toBeInTheDocument()
  await afterCardDelay()
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(row)
  const picked = container.querySelector('.resources-socket-choice[aria-pressed=true]')!
  moveTo(choiceName(picked), 2)
  await afterCardDelay()
  expect(screen.getByRole('dialog')).toHaveTextContent(GALLERY_AUGMENTS[0].name)
})

it('cancels a pending choice card when Escape closes the list from the search field', async () => {
  const { first, search, row } = openFilledSocket()
  moveTo(choiceName(first), 1)
  expect(search).toHaveFocus()
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.keyDown(search, { key: 'Escape' })
  expect(search).not.toBeInTheDocument()
  expect(row).toHaveFocus()
  await afterCardDelay()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('keeps the keyboard card when the resting mouse leaves another name', async () => {
  const { first, last, search, choices } = augmentPicker()
  moveTo(choiceName(first), 1)
  await afterCardDelay()
  expect(screen.getByRole('dialog')).toHaveTextContent(choices[0].augment.name)
  fireEvent.keyDown(search, { key: 'ArrowUp' })
  await afterCardDelay()
  expect(last).toHaveFocus()
  const card = screen.getByRole('dialog')
  expect(card).toHaveTextContent(choices[1].augment.name)
  fireEvent.pointerLeave(choiceName(first), { pointerType: 'mouse' })
  moveTo(choiceName(last), 2)
  await afterCardDelay()
  expect(screen.getByRole('dialog')).toBe(card)
})

it.each(['pending', 'open'])(
  'pins the %s card from search and returns there after reading a link',
  async (state) => {
    const { first, search, row } = openFilledSocket()
    const name = choiceName(first)
    moveTo(name, 1)
    if (state === 'open') {
      await afterCardDelay()
      expect(screen.getByRole('dialog')).toBeVisible()
    } else expect(screen.queryByRole('dialog')).toBeNull()
    tapPinKey(search)
    const card = screen.getByRole('dialog')
    expect(card).toHaveFocus()
    fireEvent.pointerLeave(name, { pointerType: 'mouse' })
    const link = card.querySelector<HTMLElement>(
      '.resources-hover-effect-row .resources-hover-anchor',
    )!
    fireEvent.click(link)
    await afterCardDelay()
    expect(screen.getAllByRole('dialog')).toHaveLength(2)
    expect(search).toBeInTheDocument()
    fireEvent.keyDown(card, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(search).toHaveFocus()
    fireEvent.keyDown(search, { key: 'Escape' })
    expect(search).not.toBeInTheDocument()
    expect(row).toHaveFocus()
  },
)

it.each(['Alt', 'press on list'])('returns to search on %s from a mouse pin', async (action) => {
  const { first, search } = openFilledSocket()
  moveTo(choiceName(first), 1)
  await afterCardDelay()
  tapPinKey(search)
  const card = screen.getByRole('dialog')
  expect(card).toHaveFocus()
  if (action === 'Alt') {
    tapPinKey(card)
    expect(card).toHaveClass('hover-card--released')
  } else {
    fireEvent.mouseDown(first)
    expect(card).not.toBeInTheDocument()
  }
  expect(search).toHaveFocus()
})

it.each(['t', 'Dead', 'Control'])('keeps Alt with %s from pinning while typing', async (key) => {
  const { first, search } = openFilledSocket()
  moveTo(choiceName(first), 1)
  await afterCardDelay()
  const isControlHeld = key === 'Control'
  fireEvent.keyDown(search, { key: 'Alt', altKey: true, ctrlKey: isControlHeld })
  if (!isControlHeld) {
    fireEvent.keyDown(search, { key, altKey: true })
    fireEvent.keyUp(search, { key, altKey: true })
  }
  fireEvent.keyUp(search, { key: 'Alt', ctrlKey: isControlHeld })
  expect(search).toHaveFocus()
  expect(screen.getByRole('dialog')).not.toHaveClass('hover-card--pinned')
})

it.each(['ArrowDown', 'ArrowUp'])(
  'walks every choice and stops at the edge with %s',
  async (key) => {
    const { search } = openFilledSocket()
    const choices = [...document.querySelectorAll<HTMLButtonElement>('.resources-socket-choice')]
    expect(choices.length).toBeGreaterThan(2)
    if (key === 'ArrowUp') choices.reverse()
    let current: HTMLElement = search
    for (const choice of [...choices, choices.at(-1)!]) {
      fireEvent.keyDown(current, { key })
      expect(choice).toHaveFocus()
      await afterCardDelay()
      expect(screen.getByRole('dialog').querySelector('.detail-card__name')!.textContent).toBe(
        choiceName(choice).textContent,
      )
      current = choice
    }
  },
)

for (const source of ['card', 'hint']) {
  it.each(['pending', 'visible'])(
    `clears the %s ${source} on a key move to a fixed choice`,
    async (state) => {
      vi.useFakeTimers()
      const choices = GALLERY_CHOICE_SHAPES.flatMap(({ pick }) =>
        pick.kind === 'option' ? [pick] : [],
      )
      const first = choices[0].option
      if (source === 'hint')
        choices[0] = {
          ...choices[0],
          option: {
            ...first,
            effects: [{ ...first.effects[0], notes: GALLERY_AUGMENTS[0].effects[0].notes }],
          },
        }
      const { container } = render(
        <QueryClientProvider client={new GalleryQueryClient()}>
          <HoverCardProvider>
            <Picker {...pickerProps()} state={{ kind: 'ready', choices, total: choices.length }} />
          </HoverCardProvider>
        </QueryClientProvider>,
      )
      const buttons = container.querySelectorAll('.resources-socket-choice')
      const line = buttons[0].querySelector('.resources-effect-line .resources-hover-anchor')!
      if (source === 'card') moveTo(line, 1)
      else fireEvent.mouseOver(line.querySelector('.resources-note-marker')!)
      if (state === 'visible') {
        await afterCardDelay()
        expect(screen.getByRole(source === 'card' ? 'dialog' : 'tooltip')).toBeVisible()
      }
      fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'ArrowUp' })
      const last = buttons[buttons.length - 1]
      expect(last).toHaveFocus()
      tapPinKey(last)
      await afterCardDelay()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.queryByRole('tooltip')).toBeNull()
      expect(last).toHaveFocus()
    },
  )
}

it('walks fixed choices without opening a card for their names', async () => {
  vi.useFakeTimers()
  const { container } = render(
    <HoverCardProvider>
      <Picker {...pickerProps()} />
    </HoverCardProvider>,
  )
  const choices = container.querySelectorAll('.resources-socket-choice')
  expect(choices.length).toBeGreaterThan(1)
  for (const choice of choices) {
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(choice).toHaveFocus()
    await afterCardDelay()
    expect(screen.queryByRole('dialog')).toBeNull()
  }
})

it('jumps to the first and last choice with Home and End and leaves editing keys to search', async () => {
  const { first, last, search } = augmentPicker()
  for (const key of ['Home', 'End', 't']) expect(fireEvent.keyDown(search, { key })).toBe(true)
  expect(search).toHaveFocus()
  fireEvent.keyDown(search, { key: 'ArrowDown' })
  expect(first).toHaveFocus()
  fireEvent.keyDown(first, { key: 'End' })
  expect(last).toHaveFocus()
  fireEvent.keyDown(last, { key: 'Home' })
  expect(first).toHaveFocus()
  expect(fireEvent.keyDown(first, { key: 'b' })).toBe(true)
  expect(first).toHaveFocus()
  vi.useRealTimers()
  await userEvent.tab({ shift: true })
  expect(search).toHaveFocus()
})

it('moves the open card to the next choice on Tab', async () => {
  const { first, last, search, choices } = augmentPicker()
  fireEvent.keyDown(search, { key: 'ArrowDown' })
  await afterCardDelay()
  expect(first).toHaveFocus()
  expect(screen.getByRole('dialog')).toHaveTextContent(choices[0].augment.name)
  vi.useRealTimers()
  await userEvent.tab()
  expect(last).toHaveFocus()
  expect(await screen.findByRole('dialog')).toHaveTextContent(choices[1].augment.name)
})

it.each(['ArrowDown', 'ArrowUp'])(
  'opens the choice on %s, pins it and returns focus before closing the list',
  async (key) => {
    const { props, choices, search, first, last } = augmentPicker()
    const choice = key === 'ArrowDown' ? first : last
    expect(search).toHaveFocus()
    fireEvent.keyDown(search, { key })
    expect(choice).toHaveFocus()
    await afterCardDelay()
    const card = screen.getByRole('dialog')
    expect(card).toHaveTextContent(choices[choice === first ? 0 : 1].augment.name)
    tapPinKey(choice)
    expect(card).toHaveFocus()
    fireEvent.keyDown(card, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(choice).toHaveFocus()
    expect(props.onClose).not.toHaveBeenCalled()
    fireEvent.keyDown(choice, { key: 'Escape' })
    expect(props.onClose).toHaveBeenCalledOnce()
  },
)

it.each(['search', 'choice'])(
  'dismisses the card before closing the list from the %s',
  async (from) => {
    const { first, props, search } = augmentPicker()
    if (from === 'search') moveTo(choiceName(first), 1)
    else fireEvent.keyDown(search, { key: 'ArrowDown' })
    await afterCardDelay()
    expect(screen.getByRole('dialog')).toBeVisible()
    const focused = from === 'search' ? search : first
    expect(focused).toHaveFocus()
    fireEvent.keyDown(focused, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(props.onClose).not.toHaveBeenCalled()
    fireEvent.keyDown(focused, { key: 'Escape' })
    expect(props.onClose).toHaveBeenCalledOnce()
  },
)

it('ignores touch, programmatic focus and stationary pointers, and still picks on click', async () => {
  const { first, last, props, choices } = augmentPicker()
  act(() => first.focus())
  moveTo(choiceName(first), 1, 'touch')
  fireEvent.mouseOver(first)
  await afterCardDelay()
  expect(screen.queryByRole('dialog')).toBeNull()
  moveTo(choiceName(first), 2)
  await afterCardDelay()
  expect(screen.getByRole('dialog')).toHaveTextContent(choices[0].augment.name)
  fireEvent.pointerLeave(choiceName(first), { pointerType: 'mouse' })
  moveTo(choiceName(last), 2)
  await afterCardDelay()
  expect(screen.queryByRole('dialog')).toBeNull()
  moveTo(choiceName(last), 3)
  await afterCardDelay()
  expect(screen.getByRole('dialog')).toHaveTextContent(choices[1].augment.name)
  fireEvent.click(last)
  expect(props.input.choose).toHaveBeenCalledWith(props.socketKey, {
    ...choices[1],
    recipePosition: 0,
  })
  expect(props.onClose).toHaveBeenCalledOnce()
})

it('closes the choice card on search and when its result disappears', async () => {
  const { first, search, props, refresh } = augmentPicker()
  moveTo(choiceName(first), 1)
  await afterCardDelay()
  expect(screen.getByRole('dialog')).toBeVisible()
  fireEvent.change(search, { target: { value: 'skill' } })
  expect(screen.queryByRole('dialog')).toBeNull()
  moveTo(choiceName(first), 2)
  await afterCardDelay()
  expect(screen.getByRole('dialog')).toBeVisible()
  props.state = { kind: 'ready', choices: [], total: 0 }
  refresh()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('returns to a choice line after its note hint', async () => {
  const { first } = augmentPicker()
  const line = first.querySelector('.resources-effect-line .resources-hover-anchor')!
  const mark = line.querySelector('.resources-note-marker')!
  moveTo(line, 1)
  await afterCardDelay()
  const title = screen.getByRole('dialog').querySelector('.detail-card__name')!.textContent!
  fireEvent.mouseOver(mark, { relatedTarget: line })
  moveTo(mark, 2)
  await afterCardDelay()
  expect(screen.getByRole('tooltip')).toHaveTextContent('observed skill bonus')
  fireEvent.mouseOut(mark, { relatedTarget: line })
  moveTo(line, 3)
  await afterCardDelay()
  expect(screen.getByRole('dialog')).toHaveTextContent(title)
})

it('covers both kinds of socket choice', () => {
  expect(new Set(GALLERY_CHOICE_SHAPES.map(({ pick }) => pick.kind))).toEqual(
    new Set(['option', 'augment']),
  )
})

it.each(GALLERY_CHOICE_SHAPES)(
  'draws the same rows and levels for $shape in the pane, hover card and list',
  ({ socketKey, pick }) => {
    for (const column of EFFECT_LINE_COLUMNS) {
      const render = column.render
      vi.spyOn(column, 'render').mockImplementation((row, heading) => (
        <span
          data-line-probe={column.key}
          data-choice-part={row.choicePart}
          data-line={isChoiceLine(row)}
        >
          {render(row, heading)}
        </span>
      ))
    }
    const socketPicks = { kind: 'readonly', picks: new Map([[socketKey, pick]]) } as const
    const { container } = render(
      <QueryClientProvider client={new GalleryQueryClient()}>
        <div data-card="">
          <ItemDetailCard item={GALLERY_CHOICE_SHAPES_ITEM} socketPicks={socketPicks} />
        </div>
        <div data-card="">
          <ItemHoverCard item={GALLERY_CHOICE_SHAPES_ITEM} socketPicks={socketPicks} />
        </div>
        <Picker
          {...pickerProps()}
          socketKey={socketKey}
          words={searchText((pick.kind === 'option' ? pick.option : pick.augment).name).words}
          choiceKind={pick.kind}
          state={{ kind: 'ready', choices: [pick], total: 1 }}
        />
      </QueryClientProvider>,
    )
    const { name, minimumLevel, effects, sets } =
      pick.kind === 'option' ? pick.option : pick.augment
    const cells = (row: Element): (string | null)[] =>
      [...row.querySelectorAll('[data-line-probe]')].map((cell) => cell.textContent)
    const choice = document.querySelector('.resources-socket-choice')!
    expect(choice.querySelector('.resources-choice-heading mark')).toBeInTheDocument()
    const listRows = [...choice.children].map((row) => {
      if (row.matches('.resources-socket-choice__name'))
        return [row.getAttribute('data-choice-part'), row.firstElementChild?.textContent]
      return [
        row.querySelector('[data-line-probe]')?.getAttribute('data-choice-part'),
        ...cells(row),
      ]
    })
    expect(choice.querySelector('.resources-socket-choice__details')?.textContent).toBe(
      minimumLevel === null ? undefined : `ML ${minimumLevel}`,
    )
    const expected = [
      ['name', name],
      ...effects.map((effect) => [
        'effect',
        effect.name,
        effect.bonusType ?? '—',
        effect.value === null ? '—' : `+${effect.value}`,
      ]),
      ...sets.map((set) => ['set', set.name, 'Set bonus', '']),
    ]
    for (const card of container.querySelectorAll('[data-card]')) {
      const rows = [
        ...card.querySelectorAll(
          `[data-row-key="${socketKey}"], [data-row-key^="${socketKey}/effect-"], [data-row-key^="${socketKey}/set-"]`,
        ),
      ]
      const cardRows = rows.map((row) => {
        const probe = row.querySelector('[data-line-probe]')!
        expect(probe.getAttribute('data-line')).toBe(
          String(row.getAttribute('data-row-key') !== socketKey),
        )
        const part = probe.getAttribute('data-choice-part')
        if (row.getAttribute('data-row-key') !== socketKey) return [part, ...cells(row)]
        const [text, type, value] = cells(row)
        expect([type, value]).toEqual(['', ''])
        const description = row.querySelector('.resources-socket-description')?.textContent
        return [part, description ? text?.slice(0, -description.length) : text]
      })
      expect(cardRows).toEqual(expected)
      expect(cardRows).toEqual(listRows)
    }
  },
)
