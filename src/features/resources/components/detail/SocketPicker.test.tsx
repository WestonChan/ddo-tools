import * as reader from '../../../../lib/searchWords'
import { itemSlots, toItem, toAugmentSummary, toSlotOption } from '../../queries/items'
import { useRef, type JSX } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { render } from '../../../../test/renderWithQueryClient'
import { DETAIL_LINES, factsAsPlainText } from '../../../../components'
import { fittedLedgerColumns } from '../../../../components/LedgerTable/ledgerModel'
import { apiFixture } from '../../../../test/apiFixture'
import {
  API_NETWORK_ERROR,
  ApiError,
  type ApiItemDetail,
  type ApiAugment,
} from '../../../../lib/api'

import {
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
afterEach(() => {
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
    fittedColumns: fittedLedgerColumns(
      EFFECT_LINE_COLUMNS,
      480,
      DETAIL_LINES.nameStartPx + DETAIL_LINES.endGutterPx,
    ),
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
