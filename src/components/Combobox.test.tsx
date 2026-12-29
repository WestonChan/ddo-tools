import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState, type JSX, type ComponentProps } from 'react'
import { slugFromPathSegment } from '../lib/api'
import { Combobox, type FilterOption } from './Combobox'
import {
  createHoverCard,
  HINT_OPEN_DELAY_MS,
  NESTED_CARD_OPEN_DELAY_MS,
  HoverCardProvider,
} from './HoverCard'
import { tapPinKey } from '../test/tapPinKey'
import { matchingFacts } from '../test/matchingFacts'

const options = [
  { value: 'back', label: 'Back' },
  { value: 'belt', label: 'Belt' },
  { value: 'body', label: 'Body' },
]

function setCaptionWidths(captionText: HTMLElement, textWidth: number, captionWidth: number): void {
  const range = document.createRange()
  Object.defineProperty(range, 'getBoundingClientRect', {
    configurable: true,
    value: () => new DOMRect(0, 0, textWidth, 12),
  })
  vi.spyOn(document, 'createRange').mockReturnValue(range)
  vi.spyOn(captionText, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, captionWidth, 12),
  )
}

function SinglePicker(): React.JSX.Element {
  const anchorRef = useRef<HTMLButtonElement>(null)
  const [isOpen, setIsOpen] = useState(true)
  const [value, setValue] = useState('')
  return (
    <>
      <button ref={anchorRef} onClick={() => setIsOpen(true)}>
        Slot
      </button>
      <output>{value}</output>
      {isOpen && (
        <Combobox
          label="Slot"
          anchorRef={anchorRef}
          options={options}
          value={value}
          onChange={setValue}
          searchPlaceholder="Find a slot…"
          onRequestClose={() => setIsOpen(false)}
        />
      )}
    </>
  )
}

function MultiPicker({
  initialValues = [],
  pickerOptions = options,
  shouldPreserveOptionOrder = false,
  shouldFilterLocally,
}: {
  initialValues?: string[]
  pickerOptions?: FilterOption[]
  shouldPreserveOptionOrder?: boolean
  shouldFilterLocally?: boolean
}): React.JSX.Element {
  const anchorRef = useRef<HTMLButtonElement>(null)
  const [values, setValues] = useState<string[]>(initialValues)
  const [isOpen, setIsOpen] = useState(true)
  return (
    <>
      <button ref={anchorRef} onClick={() => setIsOpen(true)}>
        Bonuses
      </button>
      <output>{values.join(',')}</output>
      {isOpen && (
        <Combobox
          label="Bonuses"
          anchorRef={anchorRef}
          options={pickerOptions}
          values={values}
          onChange={setValues}
          searchPlaceholder="Find a bonus…"
          onRequestClose={() => setIsOpen(false)}
          shouldPreserveOptionOrder={shouldPreserveOptionOrder}
          shouldFilterLocally={shouldFilterLocally}
        />
      )}
    </>
  )
}

function FailedPicker(): React.JSX.Element {
  const anchorRef = useRef<HTMLButtonElement>(null)
  const [value, setValue] = useState('')
  return (
    <>
      <button ref={anchorRef}>Slot</button>
      <output>{value}</output>
      <Combobox
        label="Slot"
        anchorRef={anchorRef}
        options={options}
        value={value}
        onChange={setValue}
        searchPlaceholder="Find a slot…"
        onRequestClose={() => {}}
        errorContent={<p>Could not load options</p>}
      />
    </>
  )
}

function RecoveringPicker(): JSX.Element {
  const anchorRef = useRef<HTMLButtonElement>(null)
  const [hasFailed, setHasFailed] = useState(true)
  return (
    <>
      <button ref={anchorRef}>Slot</button>
      <Combobox
        label="Slot"
        anchorRef={anchorRef}
        options={options}
        value=""
        onChange={() => {}}
        searchPlaceholder="Find a slot…"
        onRequestClose={() => {}}
        errorContent={
          hasFailed ? (
            <button type="button" onClick={() => setHasFailed(false)}>
              Retry
            </button>
          ) : undefined
        }
      />
    </>
  )
}

function HoverPicker({
  isInitiallyOpen = true,
  pickerOptions = [
    {
      value: 'Strength',
      label: 'Strength',
      detailSlug: slugFromPathSegment('strength')!,
      children: [{ value: 'Strength:Insight', label: 'Strength (Insight)' }],
    },
  ],
  prefetch,
  onChange = () => {},
}: {
  isInitiallyOpen?: boolean
  pickerOptions?: FilterOption[]
  onChange?: (values: string[]) => void
  prefetch?: () => Promise<unknown>
}): React.JSX.Element {
  const anchorRef = useRef<HTMLButtonElement>(null)
  const [isOpen, setIsOpen] = useState(isInitiallyOpen)
  return (
    <HoverCardProvider>
      <button ref={anchorRef} data-tip="Choose bonuses" onClick={() => setIsOpen(true)}>
        Bonuses
      </button>
      {isOpen && (
        <Combobox
          label="Bonuses"
          anchorRef={anchorRef}
          options={pickerOptions}
          values={[]}
          onChange={onChange}
          searchPlaceholder="Stat or enchantment…"
          onRequestClose={() => setIsOpen(false)}
          searchControl={
            <>
              <button type="button">Any</button>
              <button type="button">All</button>
            </>
          }
          extraControl={
            <label>
              <input type="checkbox" />
              Include set bonuses
            </label>
          }
          optionCard={(option) =>
            option.detailSlug
              ? createHoverCard({
                  kind: 'stat',
                  delayMs: NESTED_CARD_OPEN_DELAY_MS,
                  render: () => <a href="#details">{option.label} detail</a>,
                  prefetch,
                })
              : null
          }
        />
      )}
    </HoverCardProvider>
  )
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('marks each occurrence in the returned label, caption and alias without filtering the results', () => {
  render(
    <MultiPicker
      shouldFilterLocally={false}
      pickerOptions={[
        {
          value: 'lore',
          label: 'Lore of Lore',
          caption: ['Stat', 'Insight'],
          matchedAlias: 'Arcane Lore',
        },
        { value: 'other', label: 'Other' },
      ]}
    />,
  )
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'lore ins' } })
  expect(screen.getAllByRole('option')).toHaveLength(2)
  expect(Array.from(document.querySelectorAll('mark'), (mark) => mark.textContent)).toEqual([
    'Lore',
    'Lore',
    'Ins',
    'Lore',
  ])
})

it('draws a nested bonus type while searching and naming its full label', () => {
  render(
    <MultiPicker
      pickerOptions={[
        {
          value: 'Strength',
          label: 'Strength',
          caption: ['Stat', 'Any type'],
          children: [
            {
              value: 'Strength:Insight',
              label: 'Strength (Insight)',
              nestedLabel: 'Insight',
              itemCount: 2,
            },
          ],
        },
      ]}
    />,
  )
  const search = screen.getByRole('combobox')
  fireEvent.change(search, { target: { value: 'strength' } })
  fireEvent.click(screen.getByText(matchingFacts('Stat', 'Any type')))
  const option = screen.getByRole('option', { name: /Strength \(Insight\)/ })
  expect(within(option).getByText('Insight', { exact: true })).toBeVisible()
  expect(option).toHaveAccessibleName('Strength (Insight) 2')
  expect(option.querySelector('mark')).toBeNull()
  fireEvent.change(search, { target: { value: 'ins' } })
  expect(option.querySelector('mark')).toHaveTextContent('Ins')
  expect(option).toHaveAccessibleName('Strength (Insight) 2')
  fireEvent.click(option)
  expect(screen.getByRole('status')).toHaveTextContent('Strength:Insight')
})

it('names the alias a stat was found by under the stat, and not under its bonus types', async () => {
  render(
    <MultiPicker
      initialValues={['Spellcraft:Insight']}
      pickerOptions={[
        {
          value: 'Spellcraft',
          label: 'Spellcraft',
          caption: ['Stat', 'Insight'],
          matchedAlias: 'Arcane Lore',
          children: [
            {
              value: 'Spellcraft:Insight',
              label: 'Spellcraft (Insight)',
              nestedLabel: 'Insight',
              itemCount: 2,
              matchedAlias: 'Arcane Lore',
            },
          ],
        },
        { value: 'Charisma', label: 'Charisma', caption: ['Stat', 'Any type'], matchedAlias: null },
      ]}
    />,
  )
  const [stat, bonusType, otherStat] = screen.getAllByRole('option')
  expect(stat.querySelector('.combobox-option-caption')).toHaveTextContent(/^Stat, Insight,$/)
  expect(stat.querySelector('.combobox-option-alias')?.textContent).toBe('also: Arcane Lore')
  expect(stat.querySelector('.combobox-option-label')).toHaveTextContent(/^Spellcraft$/)
  expect(stat).toHaveTextContent(/, also: Arcane Lore$/)
  expect(bonusType).not.toHaveTextContent('also:')
  expect(otherStat).not.toHaveTextContent('also:')
  expect(within(otherStat).getByText(matchingFacts('Stat', 'Any type'))).toBeVisible()
})

it('requires a constructed option card', () => {
  // @ts-expect-error a filter cannot make its own card
  const optionCard: ComponentProps<typeof Combobox>['optionCard'] = () => ({
    kind: 'item',
    delayMs: 120,
    render: () => null,
  })
  expect(optionCard).toBeDefined()
})

it.each([0, 12345])('shows an item count of %i', (itemCount) => {
  render(<MultiPicker pickerOptions={[{ value: 'Material', label: 'Material', itemCount }]} />)
  expect(within(screen.getByRole('option')).getByText(String(itemCount))).toBeVisible()
})

it.each(['pointer', 'keyboard'])(
  'prefetches only the settled %s option with its twelve neighbours and waits for readiness',
  async (interaction) => {
    vi.useFakeTimers()
    const nearbyOptions = Array.from({ length: 30 }, (_, index) => ({
      value: `bonus-${index}`,
      label: `Bonus ${index}`,
      detailSlug: slugFromPathSegment(`bonus-${index}`)!,
    }))
    let finishPrefetch: () => void = () => {}
    const prefetch = vi.fn<
      (option: FilterOption, nearby: readonly FilterOption[]) => Promise<void>
    >(
      () =>
        new Promise<void>((resolve) => {
          finishPrefetch = resolve
        }),
    )
    const isReady = vi.fn<(option: FilterOption) => boolean>(() => false)
    render(
      <HoverCardProvider>
        <Combobox
          label="Bonuses"
          anchorRef={{ current: document.body }}
          options={nearbyOptions}
          value=""
          onChange={() => {}}
          searchPlaceholder="Find bonus"
          onRequestClose={() => {}}
          shouldPreserveOptionOrder
          optionCard={(option, nearby) =>
            createHoverCard({
              kind: 'option',
              delayMs: NESTED_CARD_OPEN_DELAY_MS,
              render: () => <span>Bonus detail</span>,
              prefetch: () => prefetch(option, nearby()),
              isReady: () => isReady(option),
            })
          }
        />
      </HoverCardProvider>,
    )
    for (let index = 1; index <= 15; index++) {
      if (interaction === 'pointer')
        fireEvent.pointerMove(screen.getByText(`Bonus ${index}`), {
          pointerType: 'mouse',
          clientY: index,
        })
      else fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
    }
    expect(prefetch).not.toHaveBeenCalled()
    await act(() => vi.advanceTimersByTimeAsync(NESTED_CARD_OPEN_DELAY_MS))
    expect(prefetch).toHaveBeenCalledExactlyOnceWith(nearbyOptions[15], nearbyOptions.slice(3, 28))
    expect(isReady).toHaveBeenLastCalledWith(nearbyOptions[15])
    expect(screen.queryByRole('dialog')).toBeNull()
    await act(async () => finishPrefetch())
    expect(screen.getByRole('dialog')).toHaveTextContent('Bonus detail')
    expect(screen.getByRole('combobox')).toHaveFocus()
  },
)

it('expands a stat found by its alias to the same bonus types as one found by its name', () => {
  const statFoundBy = (matchedAlias: string | null): FilterOption => ({
    value: 'Spellcraft',
    label: 'Spellcraft',
    caption: ['Stat', 'Any type'],
    matchedAlias,
    children: ['Competence', 'Insight'].map((bonusType) => ({
      value: `Spellcraft:${bonusType}`,
      label: `Spellcraft (${bonusType})`,
      nestedLabel: bonusType,
      itemCount: 2,
      matchedAlias,
    })),
  })
  const expandedRowLabels = (searchQuery: string, matchedAlias: string | null): string[] => {
    render(<MultiPicker pickerOptions={[statFoundBy(matchedAlias)]} shouldFilterLocally={false} />)
    const search = screen.getByRole('combobox')
    fireEvent.change(search, { target: { value: searchQuery } })
    fireEvent.keyDown(search, { key: 'ArrowRight' })
    const rowLabels = screen.getAllByRole('option').map((row) => row.textContent)
    cleanup()
    return rowLabels
  }
  const rowsFoundByName = expandedRowLabels('spellcraft', null)

  expect(rowsFoundByName).toHaveLength(3)
  expect(expandedRowLabels('spellsight', 'Spellsight')).toEqual([
    `${rowsFoundByName[0]}, also: Spellsight`,
    ...rowsFoundByName.slice(1),
  ])
})

describe('Combobox', () => {
  it('returns focus to its search input when a failed vocabulary recovers after Retry', async () => {
    render(<RecoveringPicker />)
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    expect(screen.getByRole('combobox', { name: 'Slot' })).toHaveFocus()
  })
  it('does not activate cached options while showing a failed vocabulary', async () => {
    render(<FailedPicker />)
    const search = screen.getByRole('combobox', { name: 'Slot' })
    expect(search).not.toHaveAttribute('aria-activedescendant')
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('shows the first hovered option after leaving the opening chip hint', async () => {
    const user = userEvent.setup()
    render(<HoverPicker isInitiallyOpen={false} />)
    const chip = screen.getByRole('button', { name: 'Bonuses' })
    fireEvent.mouseOver(chip)
    await user.click(chip)
    const option = screen.getByText('Strength')
    fireEvent.pointerMove(option, { pointerType: 'mouse' })
    fireEvent.mouseOut(chip, { relatedTarget: option })
    expect(await screen.findByRole('dialog')).toHaveTextContent('Strength detail')
  })

  it('returns focus to the search field after clearing selected values', async () => {
    render(<MultiPicker initialValues={['back']} />)
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByRole('combobox', { name: 'Bonuses' })).toHaveFocus()
  })

  it.each(['pointer', 'ArrowDown', 'ArrowUp'])(
    'opens an option card by %s and closes the card before the picker',
    async (interaction) => {
      const user = userEvent.setup()
      render(<HoverPicker />)
      const listbox = screen.getByRole('listbox', { name: 'Bonuses' })
      expect(listbox.querySelectorAll('[tabindex="0"]')).toHaveLength(0)
      expect(listbox.querySelector('button')).toBeNull()
      expect(screen.queryByRole('dialog')).toBeNull()
      if (interaction === 'pointer') await user.hover(screen.getByText('Strength'))
      else await user.keyboard(`{${interaction}}`)
      expect(await screen.findByRole('dialog')).toHaveTextContent('Strength detail')
      expect(screen.getByRole('dialog')).toHaveAttribute('data-kind', 'stat')
      expect(screen.getByRole('combobox', { name: 'Bonuses' })).toHaveFocus()
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByRole('combobox', { name: 'Bonuses' })).toBeInTheDocument()
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('combobox', { name: 'Bonuses' })).toBeNull()
      await user.click(screen.getByRole('button', { name: 'Bonuses' }))
      await user.keyboard('{ArrowRight}')
      expect(screen.getByRole('option', { name: 'Strength (Insight)' })).toBeInTheDocument()
      await user.keyboard('{ArrowLeft}')
      expect(screen.queryByRole('option', { name: 'Strength (Insight)' })).toBeNull()
      await user.click(screen.getByRole('button', { name: 'All' }))
      for (
        let index = 0;
        index < 3 &&
        !screen.getByRole('checkbox', { name: 'Include set bonuses' }).matches(':focus');
        index++
      ) {
        await user.tab()
        expect(screen.getByRole('option', { name: 'Strength' })).not.toHaveFocus()
      }
      expect(screen.getByRole('checkbox', { name: 'Include set bonuses' })).toHaveFocus()
    },
  )

  it('fits the option card beside the menu in the fixed box while zoomed', async () => {
    vi.useFakeTimers()
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(375)
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024)
    const bounds = new DOMRect(-300, -100, 1024, 768)
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue(
      Object.assign([bounds], { item: (index: number) => (index === 0 ? bounds : null) }),
    )
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(350, 32, 268, 320),
    )
    render(<HoverPicker />)
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
    await act(() => vi.runAllTimersAsync())
    expect(screen.getByRole('dialog')).toHaveStyle({ left: '222px', top: '132px', width: '420px' })
  })

  it.each(['pointer', 'keyboard'])(
    'places the %s card beside the menu without intersecting the listbox',
    async (interaction) => {
      vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1440)
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        if (this.matches('.combobox-menu')) return new DOMRect(400, 32, 268, 320)
        if (this.matches('.combobox-options')) return new DOMRect(400, 72, 268, 236)
        if (this.matches('.hover-card')) return new DOMRect(0, 0, 420, 180)
        return new DOMRect(0, 0, 100, 28)
      })
      const user = userEvent.setup()
      render(<HoverPicker />)
      if (interaction === 'pointer') await user.hover(screen.getByText('Strength'))
      else await user.keyboard('{ArrowDown}')
      const card = await screen.findByRole('dialog')
      const listboxRect = screen.getByRole('listbox').getBoundingClientRect()
      await waitFor(() => expect(card.style.left).not.toBe(''))
      const cardLeft = Number.parseFloat(card.style.left)
      expect(cardLeft).toBeGreaterThanOrEqual(676)
      expect(cardLeft >= listboxRect.right || cardLeft + 420 <= listboxRect.left).toBe(true)
    },
  )

  it.each(['open', 'pending'] as const)(
    'closes a %s card when its highlighted row changes identity or disappears',
    async (cardState) => {
      vi.useFakeTimers()
      const original = {
        value: 'strength',
        label: 'Strength',
        detailSlug: slugFromPathSegment('strength')!,
      }
      const replacement = {
        value: 'dodge',
        label: 'Dodge',
        detailSlug: slugFromPathSegment('dodge')!,
      }
      const prefetch = vi.fn().mockResolvedValue(undefined)
      const view = render(<HoverPicker pickerOptions={[original]} prefetch={prefetch} />)
      const originalMatchedByAlias = { ...original, matchedAlias: 'Mighty' }
      for (const nextOptions of [[replacement], [originalMatchedByAlias], []]) {
        view.rerender(<HoverPicker pickerOptions={[original]} prefetch={prefetch} />)
        fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
        if (cardState === 'open') {
          await act(() => vi.runAllTimersAsync())
          expect(screen.getByRole('dialog')).toHaveTextContent('Strength detail')
        }
        view.rerender(<HoverPicker pickerOptions={[{ ...original }]} prefetch={prefetch} />)
        if (cardState === 'open') expect(screen.getByRole('dialog')).toBeVisible()
        prefetch.mockClear()
        view.rerender(<HoverPicker pickerOptions={nextOptions} prefetch={prefetch} />)
        await act(() => vi.runAllTimersAsync())
        expect(screen.queryByRole('dialog')).toBeNull()
        expect(prefetch).not.toHaveBeenCalled()
      }
    },
  )

  it.each(['ArrowLeft', 'ArrowRight', 'Enter', 't', 'blur'])(
    'closes the keyboard card on %s and keeps T as search text',
    async (key) => {
      const user = userEvent.setup()
      render(<HoverPicker />)
      await user.keyboard('{ArrowDown}')
      expect(await screen.findByRole('dialog')).toBeVisible()
      if (key === 'blur') await user.tab()
      else await user.keyboard(key === 't' ? 't' : `{${key}}`)
      expect(screen.queryByRole('dialog')).toBeNull()
      if (key === 't') {
        expect(screen.getByRole('combobox')).toHaveValue('t')
        expect(document.querySelector('.hover-card--pinned')).toBeNull()
      }
    },
  )

  it.each(['pointer', 'ArrowDown'])(
    'pins the option opened by %s and restores the search on Escape',
    async (interaction) => {
      const user = userEvent.setup()
      render(<HoverPicker />)
      const search = screen.getByRole('combobox')
      if (interaction === 'pointer') await user.hover(screen.getByText('Strength'))
      else await user.keyboard('{ArrowDown}')
      const card = await screen.findByRole('dialog')
      expect(search).toHaveFocus()
      tapPinKey(search)
      expect(card).toHaveFocus()
      await user.tab()
      expect(within(card).getByRole('link')).toHaveFocus()
      expect(search).toBeInTheDocument()
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(search).toHaveFocus()
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('combobox')).toBeNull()
    },
  )

  it('closes the option card on Alt with a letter without pinning', async () => {
    const user = userEvent.setup()
    render(<HoverPicker />)
    await user.keyboard('{ArrowDown}')
    expect(await screen.findByRole('dialog')).toBeVisible()
    await user.keyboard('{Alt>}t{/Alt}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('combobox')).toHaveFocus()
  })

  it('opens the same keyboard row again after Escape without moving DOM focus', async () => {
    const user = userEvent.setup()
    render(<HoverPicker />)
    for (const key of ['ArrowDown', 'ArrowUp']) {
      await user.keyboard(`{${key}}`)
      expect(await screen.findByRole('dialog')).toHaveTextContent('Strength detail')
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByRole('combobox')).toHaveFocus()
    }
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it.each([false, true])(
    'ignores stationary caption entry with an existing hint: %s',
    async (hasHint) => {
      vi.useFakeTimers()
      render(
        <HoverPicker
          pickerOptions={[
            { value: 'strength', label: 'Strength', detailSlug: slugFromPathSegment('strength')! },
            {
              value: 'dodge',
              label: 'Dodge',
              caption: ['A clipped caption'],
              detailSlug: slugFromPathSegment('dodge')!,
            },
          ]}
        />,
      )
      const [first, second] = screen.getAllByRole('option')
      const caption = second!.querySelector('.combobox-option-caption')!
      setCaptionWidths(within(second!).getByText('A clipped caption'), 200, 20)
      if (hasHint) {
        fireEvent.pointerMove(caption, { pointerType: 'mouse', clientX: 40, clientY: 40 })
        await act(() => vi.runAllTimersAsync())
        expect(screen.getByRole('tooltip')).toHaveTextContent('A clipped caption')
        fireEvent.mouseOut(caption, { relatedTarget: first, clientX: 20, clientY: 20 })
      }
      fireEvent.mouseEnter(first!, { clientX: 20, clientY: 20 })
      fireEvent.pointerMove(first!, { pointerType: 'mouse', clientX: 20, clientY: 20 })
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowUp' })
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      await act(() => vi.runAllTimersAsync())
      expect(screen.getByRole('dialog')).toHaveTextContent('Strength detail')
      fireEvent.mouseOut(first!, { relatedTarget: caption, clientX: 20, clientY: 20 })
      fireEvent.mouseOver(caption, { relatedTarget: first, clientX: 20, clientY: 20 })
      await act(() => vi.runAllTimersAsync())
      expect(screen.queryByRole('tooltip')).toBeNull()
      expect(screen.getByRole('dialog')).toHaveTextContent('Strength detail')
      fireEvent.pointerMove(caption, { pointerType: 'mouse', clientX: 21, clientY: 20 })
      await act(() => vi.runAllTimersAsync())
      expect(screen.getByRole('tooltip')).toHaveTextContent('A clipped caption')
    },
  )

  it('keeps Enter on the highlighted option when the mouse previews another name', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <HoverPicker
        onChange={onChange}
        pickerOptions={[
          { value: 'strength', label: 'Strength', detailSlug: slugFromPathSegment('strength')! },
          { value: 'dodge', label: 'Dodge', detailSlug: slugFromPathSegment('dodge')! },
        ]}
      />,
    )
    const search = screen.getByRole('combobox')
    const first = screen.getByRole('option', { name: 'Strength' })
    expect(search).toHaveAttribute('aria-activedescendant', first.id)
    await user.hover(screen.getByText('Dodge'))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Dodge detail')
    expect(search).toHaveAttribute('aria-activedescendant', first.id)
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith(['strength'])
  })

  it('never prefetches from the check, count, caption, alias or empty row space', async () => {
    vi.useFakeTimers()
    const prefetch = vi.fn().mockResolvedValue(undefined)
    render(
      <HoverPicker
        prefetch={prefetch}
        pickerOptions={[
          {
            value: 'strength',
            label: 'Strength',
            detailSlug: slugFromPathSegment('strength')!,
            itemCount: 0,
          },
          {
            value: 'dodge',
            label: 'Dodge',
            detailSlug: slugFromPathSegment('dodge')!,
            caption: ['Stat'],
            matchedAlias: 'Evasion',
          },
        ]}
      />,
    )
    const row = screen.getByRole('option', { name: /Strength/ })
    const caption = screen.getByText('Stat')
    setCaptionWidths(caption, 40, 60)
    for (const target of [
      row,
      row.querySelector('.combobox-check')!,
      screen.getByText('0'),
      caption,
      screen.getByText(/Evasion/),
    ]) {
      fireEvent.mouseOver(target)
      fireEvent.pointerMove(target, { pointerType: 'mouse' })
      await act(() => vi.runAllTimersAsync())
      expect(prefetch).not.toHaveBeenCalled()
      expect(screen.queryByRole('dialog')).toBeNull()
    }
  })

  it('moves the highlight to a clicked row after keyboard navigation', () => {
    render(<MultiPicker />)
    const search = screen.getByRole('combobox')
    const rows = screen.getAllByRole('option')
    fireEvent.mouseMove(rows[0]!, { clientX: 20, clientY: 20 })
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    expect(search).toHaveAttribute('aria-activedescendant', rows[1]!.id)
    fireEvent.click(rows[0]!, { clientX: 20, clientY: 20 })
    expect(search).toHaveAttribute('aria-activedescendant', rows[0]!.id)
    expect(rows[0]).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    expect(search).toHaveAttribute('aria-activedescendant', rows[1]!.id)
  })

  it('tracks a stationary pointer in empty menu space before options appear', () => {
    const view = render(<HoverPicker pickerOptions={[]} />)
    const menu = screen.getByRole('group', { name: 'Bonuses picker' })
    fireEvent.mouseMove(menu, { clientX: 20, clientY: 120 })
    view.rerender(
      <HoverPicker
        pickerOptions={[
          { value: 'strength', label: 'Strength' },
          { value: 'dodge', label: 'Dodge' },
        ]}
      />,
    )
    const search = screen.getByRole('combobox')
    const rows = screen.getAllByRole('option')
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    expect(search).toHaveAttribute('aria-activedescendant', rows[1]!.id)
    fireEvent.mouseOut(menu, { relatedTarget: rows[0], clientX: 20, clientY: 120 })
    fireEvent.mouseOver(rows[0]!, { relatedTarget: menu, clientX: 20, clientY: 120 })
    expect(search).toHaveAttribute('aria-activedescendant', rows[1]!.id)
  })

  it('does not open cards on mount or after typing and closes on a cardless row', async () => {
    vi.useFakeTimers()
    render(<HoverPicker />)
    const search = screen.getByRole('combobox')
    await act(() => vi.runAllTimersAsync())
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.change(search, { target: { value: 'str' } })
    await act(() => vi.runAllTimersAsync())
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    await act(() => vi.advanceTimersByTimeAsync(NESTED_CARD_OPEN_DELAY_MS))
    expect(screen.getByRole('dialog')).toHaveTextContent('Strength detail')
    fireEvent.keyDown(search, { key: 'ArrowRight' })
    expect(screen.getByRole('option', { name: 'Strength (Insight)' })).toBeVisible()
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    await act(() => vi.runAllTimersAsync())
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it.each([
    { interaction: 'pointer', width: 375, left: 8 },
    { interaction: 'keyboard', width: 375, left: 8 },
    { interaction: 'pointer', width: 768, left: 100 },
    { interaction: 'keyboard', width: 768, left: 100 },
    { interaction: 'pointer', width: 1024, left: 350 },
    { interaction: 'keyboard', width: 1024, left: 350 },
  ])(
    'opens the $interaction card after the usual delay without side room at $width px',
    async ({ interaction, width, left }) => {
      vi.useFakeTimers()
      vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(width)
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(left, 32, 268, 320),
      )
      const prefetch = vi.fn().mockResolvedValue(undefined)
      render(<HoverPicker prefetch={prefetch} />)
      if (interaction === 'pointer')
        fireEvent.pointerMove(screen.getByText('Strength'), { pointerType: 'mouse' })
      else fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      expect(prefetch).not.toHaveBeenCalled()
      await act(() => vi.advanceTimersByTimeAsync(NESTED_CARD_OPEN_DELAY_MS - 1))
      expect(screen.queryByRole('dialog')).toBeNull()
      await act(() => vi.advanceTimersByTimeAsync(1))
      expect(screen.getByRole('dialog')).toHaveTextContent('Strength detail')
      expect(prefetch).toHaveBeenCalledOnce()
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      expect(screen.queryByRole('combobox')).toBeNull()
    },
  )

  it.each([
    { width: 1440, left: 8 },
    { width: 375, left: 8 },
    { width: 1024, left: 350 },
  ])('uses a keyboard card before a clipped-caption hint at $width px', async ({ width, left }) => {
    vi.useFakeTimers()
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(width)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(left, 32, 268, 320),
    )
    render(
      <HoverPicker
        pickerOptions={[
          {
            value: 'Strength',
            label: 'Strength',
            detailSlug: slugFromPathSegment('strength')!,
            caption: ['Stat', 'Any type'],
          },
        ]}
      />,
    )
    setCaptionWidths(screen.getByText(matchingFacts('Stat', 'Any type')), 180, 50)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.matches('.combobox-option-caption .separated-facts')
        ? new DOMRect(0, 0, 50, 12)
        : new DOMRect(left, 32, 268, 320)
    })
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
    await act(() => vi.runAllTimersAsync())
    expect(screen.getByRole('dialog')).toHaveTextContent('Strength detail')
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('hides a pointer card when the user switches to keyboard navigation', async () => {
    const user = userEvent.setup()
    render(<HoverPicker />)
    await user.hover(screen.getByText('Strength'))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    await user.keyboard('{ArrowRight}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('option', { name: 'Strength (Insight)' })).toBeInTheDocument()
  })

  it.each(['mouse', 'keyboard'])(
    'rechecks fractional caption overflow for %s after widths change',
    async (interaction) => {
      const user = userEvent.setup()
      render(
        <HoverCardProvider>
          <MultiPicker pickerOptions={[{ value: 'group', label: 'Bonus', caption: ['Group'] }]} />
        </HoverCardProvider>,
      )
      const caption = screen.getByText('Group')
      for (const { textWidth, captionWidth, shouldShowHint } of [
        { textWidth: 60.4, captionWidth: 60.4, shouldShowHint: false },
        { textWidth: 60.4, captionWidth: 60.1, shouldShowHint: true },
        { textWidth: 60.4, captionWidth: 60.7, shouldShowHint: false },
        { textWidth: 0, captionWidth: 0, shouldShowHint: false },
      ]) {
        setCaptionWidths(caption, textWidth, captionWidth)
        if (interaction === 'mouse') {
          await user.unhover(caption)
          await user.hover(caption)
        } else {
          await user.keyboard('{ArrowDown}')
        }
        if (shouldShowHint) {
          expect(await screen.findByRole('tooltip')).toHaveTextContent('Group')
        } else {
          await new Promise((resolve) => setTimeout(resolve, HINT_OPEN_DELAY_MS + 20))
          expect(screen.queryByRole('tooltip')).toBeNull()
        }
      }
    },
  )

  it('clears keyboard hints on captionless options and an empty search result', async () => {
    const user = userEvent.setup()
    render(
      <HoverCardProvider>
        <MultiPicker
          initialValues={['first']}
          pickerOptions={[
            { value: 'first', label: 'First', caption: ['First caption'] },
            { value: 'second', label: 'Second', caption: ['Second caption'] },
            { value: 'plain', label: 'Plain' },
            { value: 'empty', label: 'Empty', caption: [] },
          ]}
        />
      </HoverCardProvider>,
    )
    for (const caption of ['First caption', 'Second caption']) {
      setCaptionWidths(screen.getByText(caption), 120, 60)
    }
    await user.keyboard('{ArrowDown}')
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Second caption')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Clear' })).toHaveFocus()
    expect(screen.queryByRole('tooltip')).toBeNull()
    await user.tab({ shift: true })
    await user.keyboard('{ArrowDown}')
    expect(screen.queryByRole('tooltip')).toBeNull()
    await user.keyboard('{ArrowDown}')
    expect(screen.queryByRole('tooltip')).toBeNull()
    await user.keyboard('{ArrowDown}')
    expect(await screen.findByRole('tooltip')).toHaveTextContent('First caption')
    await user.type(screen.getByRole('combobox'), 'unmatched')
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    await user.keyboard('{ArrowDown}')
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('keeps caption hints compatible with expanding types and selecting a child', async () => {
    const user = userEvent.setup()
    render(
      <HoverCardProvider>
        <MultiPicker
          pickerOptions={[
            {
              value: 'Strength',
              label: 'Strength',
              caption: ['Stat', 'Any type'],
              children: [{ value: 'Strength:Insight', label: 'Strength (Insight)', itemCount: 2 }],
            },
          ]}
        />
      </HoverCardProvider>,
    )
    const caption = screen.getByText(matchingFacts('Stat', 'Any type'))
    setCaptionWidths(caption, 120, 60)
    await user.hover(caption)
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Stat, Any type')
    await user.click(caption)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    const child = screen.getByRole('option', { name: /Strength \(Insight\)/ })
    await user.click(child)
    expect(screen.getByRole('status')).toHaveTextContent('Strength:Insight')
    expect(screen.getByRole('combobox')).toHaveFocus()
    await user.click(caption)
    expect(screen.queryByRole('option', { name: /Strength \(Insight\)/ })).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Strength:Insight')
  })

  it('filters without case sensitivity, wraps the highlight, and closes after a single pick', async () => {
    render(<SinglePicker />)
    const search = screen.getByRole('combobox', { name: 'Slot' })
    expect(search).toHaveFocus()
    expect(search).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getAllByRole('option')).toHaveLength(3)
    await userEvent.type(search, 'B')
    expect(screen.getAllByRole('option')).toHaveLength(3)
    await userEvent.keyboard('{ArrowUp}{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('body')
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.getByRole('button', { name: 'Slot' })).toHaveFocus()
  })

  it('wraps ArrowDown and closes on an outside mousedown', async () => {
    render(<SinglePicker />)
    const search = screen.getByRole('combobox', { name: 'Slot' })
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
    expect(search).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[0].id)
    await userEvent.click(document.body)
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('toggles multiple checks, retains the picker, and counts selected options', async () => {
    render(<MultiPicker />)
    const search = screen.getByRole('combobox', { name: 'Bonuses' })
    await userEvent.type(search, 'Be')
    expect(screen.getAllByRole('option')).toHaveLength(1)
    expect(document.querySelector('.combobox-footer')).toHaveTextContent(/^1 of 3$/)
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('belt')
    expect(screen.getByRole('combobox')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Belt' })).toHaveAttribute('aria-selected', 'true')
    expect(
      screen.getByText(matchingFacts('1 of 3', '1 selected')).closest('.combobox-footer'),
    ).not.toBeNull()
    await userEvent.clear(search)
    expect(screen.queryByRole('button', { name: 'Clear Bonuses' })).toBeNull()
    await userEvent.click(screen.getByRole('option', { name: 'Belt' }))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(document.querySelector('.combobox-footer')).toHaveTextContent(/^3 of 3$/)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.getByRole('button', { name: 'Bonuses' })).toHaveFocus()
  })

  it('formats both footer counts for a full vocabulary', () => {
    const vocabulary = Array.from({ length: 2162 }, (_, index) => ({
      value: String(index),
      label: `Bonus ${index}`,
    }))
    render(<MultiPicker pickerOptions={vocabulary} />)
    expect(document.querySelector('.combobox-footer')).toHaveTextContent('2,162 of 2,162')
  })

  it('places selections from opening first and keeps option rows fixed until reopening', async () => {
    const user = userEvent.setup()
    render(<MultiPicker initialValues={['body', 'back']} />)
    const optionLabels = (): string[] =>
      screen.getAllByRole('option').map((option) => option.textContent ?? '')
    expect(optionLabels()).toEqual(['Back', 'Body', 'Belt'])
    expect(screen.getByRole('option', { name: 'Body' }).parentElement).toHaveClass(
      'combobox-option-wrap--divider',
    )
    expect(screen.getByRole('option', { name: 'Back' }).parentElement).not.toHaveClass(
      'combobox-option-wrap--divider',
    )
    const search = screen.getByRole('combobox', { name: 'Bonuses' })
    await user.type(search, 'be')
    expect(optionLabels()).toEqual(['Belt'])
    expect(screen.getByRole('option', { name: 'Belt' }).parentElement).not.toHaveClass(
      'combobox-option-wrap--divider',
    )
    await user.clear(search)
    await user.click(screen.getByRole('option', { name: 'Belt' }))
    expect(optionLabels()).toEqual(['Back', 'Body', 'Belt'])
    expect(screen.getByRole('option', { name: 'Body' }).parentElement).toHaveClass(
      'combobox-option-wrap--divider',
    )
    expect(screen.getByRole('option', { name: 'Belt' })).toHaveAttribute('aria-selected', 'true')
    await user.type(search, 'bo')
    expect(optionLabels()).toEqual(['Body'])
    expect(screen.getByRole('option', { name: 'Body' }).parentElement).not.toHaveClass(
      'combobox-option-wrap--divider',
    )
    await user.clear(search)
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    expect(optionLabels()).toEqual(['Back', 'Belt', 'Body'])
    expect(document.querySelector('.combobox-option-wrap--divider')).toBeNull()
  })

  it('omits the divider when no options were pinned or every visible option was pinned', () => {
    const view = render(<MultiPicker />)
    expect(document.querySelector('.combobox-option-wrap--divider')).toBeNull()
    view.unmount()
    render(<MultiPicker initialValues={['back', 'belt', 'body']} />)
    expect(document.querySelector('.combobox-option-wrap--divider')).toBeNull()
  })

  it('pins an existing selection when vocabulary options arrive after opening', () => {
    const view = render(<MultiPicker initialValues={['body']} pickerOptions={[]} />)
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    view.rerender(<MultiPicker initialValues={['body']} pickerOptions={options} />)
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Body',
      'Back',
      'Belt',
    ])
    expect(screen.getByRole('option', { name: 'Body' }).parentElement).toHaveClass(
      'combobox-option-wrap--divider',
    )
  })

  it('pins a parent whose type was selected when reopening an order-preserving picker', async () => {
    const user = userEvent.setup()
    render(
      <MultiPicker
        initialValues={['Constitution:Insight']}
        shouldPreserveOptionOrder
        pickerOptions={[
          { value: 'Strength', label: 'Strength' },
          {
            value: 'Constitution',
            label: 'Constitution',
            children: [{ value: 'Constitution:Insight', label: 'Constitution (Insight)' }],
          },
          { value: 'Vorpal', label: 'Vorpal' },
        ]}
      />,
    )
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Constitution')
    expect(
      screen.getByRole('option', { name: 'Constitution (Insight)' }).parentElement,
    ).toHaveClass('combobox-option-wrap--divider')
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Bonuses' }))
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Constitution')
  })
})
