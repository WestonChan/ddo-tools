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

import {
  GALLERY_AUGMENTS,
  GALLERY_CHOICE_SHAPES,
  GALLERY_CHOICE_SHAPES_ITEM,
} from '../../dev/galleryItems'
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

it('lists a choice’s minimum level beside its name, and its bonus type only on its lines', () => {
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
      augment.min_level === null ? '' : `ML ${augment.min_level}`,
    ),
  )
  expect(details.some((text) => text !== '')).toBe(true)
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
it.each(GALLERY_CHOICE_SHAPES)(
  'draws a choice with $shape alike as a picked row and in the list',
  ({ socketKey, pick }) => {
    for (const column of EFFECT_LINE_COLUMNS) {
      const render = column.render
      vi.spyOn(column, 'render').mockImplementation((row, heading) => (
        <span data-line-probe={column.key}>{render(row, heading)}</span>
      ))
    }
    const { container } = render(
      <>
        <ItemDetailCard
          item={GALLERY_CHOICE_SHAPES_ITEM}
          socketPicks={{ kind: 'readonly', picks: new Map([[socketKey, pick]]) }}
        />
        <Picker {...pickerProps()} state={{ kind: 'ready', choices: [pick], total: 1 }} />
      </>,
    )
    const { name, minimumLevel, effects, setNames } = pick.option
    const cells = (element: Element): (string | null)[] =>
      [...element.querySelectorAll('[data-line-probe]')].map((cell) => cell.textContent)
    const pickedRow = container.querySelector(`[data-row-key="${socketKey}"]`)!
    const pickedLines = [...container.querySelectorAll(`[data-row-key^="${socketKey}/effect-"]`)]
    const choice = document.querySelector('.resources-socket-choice')!
    const choiceLines = [...choice.querySelectorAll('.resources-effect-line')]
    const expectedLines = effects.map((effect) => [
      effect.name,
      effect.bonusType ?? '—',
      effect.value === null ? '—' : `+${effect.value}`,
    ])
    expect(pickedLines.map(cells)).toEqual(expectedLines)
    expect(choiceLines.map(cells)).toEqual(expectedLines)

    const label = effects.length === 0 && setNames.length > 0 ? 'Set bonus' : ''
    const [pickedName, pickedType, pickedValue] = cells(pickedRow)
    expect(pickedName).toContain(name)
    expect([pickedType, pickedValue]).toEqual([label, label && '—'])
    expect(choice.querySelector('.resources-socket-choice__name')).toHaveTextContent(name)
    expect(choice.querySelector('.resources-socket-choice__details')?.textContent).toBe(
      [label, `ML ${minimumLevel}`].filter(Boolean).join(', '),
    )
  },
)
