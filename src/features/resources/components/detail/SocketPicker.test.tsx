import { itemSlots, toItem, toAugmentSummary, toSlotOption } from '../../queries/items'
import { useRef, type JSX } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { render } from '../../../../test/renderWithQueryClient'
import { apiFixture } from '../../../../test/apiFixture'
import {
  API_NETWORK_ERROR,
  ApiError,
  type ApiItemDetail,
  type ApiAugment,
} from '../../../../lib/api'

import scepterResponse from '../../queries/fixtures/item-magistrates-scepter-level-28.json'
import { ItemDetailCard } from './ItemDetailCard'
import { EFFECT_LINE_COLUMNS } from './effectLineColumns'
import collectiveResponse from '../../queries/fixtures/item-legendary-collective-sight.json'
import strengthResponse from '../../queries/fixtures/augments-picker-blue-strength.json'
import augmentResponse from '../../queries/fixtures/augments-page-blue-defense.json'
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
const augmentChoices: SocketChoice[] = augmentResponse.augments.map((augment) => ({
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
it('chooses through the input and shows only returned picks as pressed without menu chrome', async () => {
  const props = pickerProps()
  const { rerender } = render(<Picker {...props} />)
  expect(screen.getByRole('group', { name: `${slotName(fixedSocket)} choices` })).toBeVisible()
  expect(screen.queryByText(slotName(fixedSocket))).toBeNull()
  expect(screen.queryByText(`${fixedChoices.length} choices`)).toBeNull()
  expect(screen.queryByRole('searchbox')).toBeNull()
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
})

it('lists a choice’s bonus type and minimum level, whichever of them it has', () => {
  render(
    <Picker
      {...pickerProps()}
      choiceKind="augment"
      state={{ kind: 'ready', choices: strengthChoices, total: strengthChoices.length }}
    />,
  )
  const details = [...document.querySelectorAll('.resources-socket-choice__details')].map(
    (element) => element.textContent,
  )
  expect(details).toEqual(
    strengthResponse.augments.map((augment) =>
      [
        augment.effects.length === 1 ? augment.effects[0].bonus_type : null,
        augment.min_level === null ? null : `ML ${augment.min_level}`,
      ]
        .filter(Boolean)
        .join(', '),
    ),
  )
  expect(details.some((text) => text?.includes(', '))).toBe(true)
})
it('uses the served evidence for picker tints and the legend together', () => {
  const choices = sonic.options.map((row) => ({
    kind: 'option' as const,
    position: row.position,
    option: toSlotOption(apiFixture(row) as ApiOptionRow, '/options', ''),
  }))
  const props = pickerProps()
  const { container, rerender } = render(
    <Picker {...props} state={{ kind: 'ready', choices, total: choices.length }} />,
  )
  expect(screen.getByText('Matches your Bonuses filter')).toBeVisible()
  expect(container.querySelectorAll('.resources-socket-choice--matched')).toHaveLength(
    sonic.options.filter((row) => row.matched.effects.length || row.matched.set_tiers.length)
      .length,
  )
  rerender(<Picker {...props} />)
  expect(container.querySelector('.resources-socket-choice--matched')).toBeNull()
  expect(screen.queryByText('Matches your Bonuses filter')).toBeNull()
})
it('searches augments without a Remove button and returns focus on Escape', async () => {
  const props = pickerProps()
  props.slotName = slotName(colorSocket)
  props.choiceKind = 'augment'
  props.socketKey = `socket-${colorSocket.sortOrder}`
  props.state = { kind: 'ready', choices: augmentChoices, total: augmentChoices.length }
  props.input.picks = new Map([[props.socketKey, { ...augmentChoices[0], recipePosition: 0 }]])
  render(<Picker {...props} />)
  const search = screen.getByRole('searchbox')
  fireEvent.change(search, { target: { value: 'Defense' } })
  expect(props.onSearchQueryChange).toHaveBeenCalledWith('Defense')
  expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
  search.focus()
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
it('renders every multi-line effect from the socket row cell declaration', () => {
  const item = toItem(apiFixture(scepterResponse) as ApiItemDetail)
  const socket = itemSlots(item).find((socket) =>
    socket.options.some((option) => option.effects.length > 1),
  )!
  const position = socket.options.findIndex((option) => option.effects.length > 1)
  const option = socket.options[position]
  const pick = { kind: 'option' as const, position, option, recipePosition: 0 }
  for (const column of EFFECT_LINE_COLUMNS) {
    const render = column.render
    vi.spyOn(column, 'render').mockImplementation((row, heading) => (
      <span data-line-probe={column.key}>{render(row, heading)}</span>
    ))
  }
  const props = pickerProps()
  const { container } = render(
    <>
      <ItemDetailCard
        item={item}
        socketPicks={{ kind: 'readonly', picks: new Map([[`socket-${socket.sortOrder}`, pick]]) }}
      />
      <Picker
        {...props}
        slotName={slotName(socket)}
        state={{ kind: 'ready', choices: [pick], total: 1 }}
      />
    </>,
  )
  const rows = [
    ...container.querySelectorAll(`[data-row-key^="socket-${socket.sortOrder}/effect-"]`),
  ]
  const pickerLines = [
    ...container.querySelectorAll('.resources-socket-choice .resources-effect-line'),
  ]
  expect(pickerLines).toHaveLength(option.effects.length)
  expect(rows).toHaveLength(option.effects.length)
  for (const [position, line] of pickerLines.entries()) {
    const cells = (element: Element): (string | null)[][] =>
      [...element.querySelectorAll('[data-line-probe]')].map((cell) => [
        cell.getAttribute('data-line-probe'),
        cell.textContent,
      ])
    expect(cells(line)).toEqual(cells(rows[position]))
    expect(cells(line).map(([key]) => key)).toEqual(EFFECT_LINE_COLUMNS.map((column) => column.key))
    expect(line).toHaveTextContent(option.effects[position].name)
  }
})
