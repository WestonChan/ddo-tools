import { FixedBox, type FixedRect } from '../fixedBox'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useEffect, useState, type ReactNode } from 'react'
import {
  createHoverCard,
  HintAnchor,
  HoverCardProvider,
  HoverCardPreview,
  positionedCard,
  positionedCardBeside,
  useHoverCard,
  useClearHoverCards,
  type HoverCard,
} from './HoverCard'
import { useHoverCardControl } from '../index'
import { LedgerTable } from '../LedgerTable'
import { StructuredDetailCard, detailCardSection } from '../DetailCard'
import { matchingFacts } from '../../test/matchingFacts'
import { tapPinKey } from '../../test/tapPinKey'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function NestedAnchor(): React.JSX.Element {
  const [isSelected, setIsSelected] = useState(false)
  const anchor = useHoverCard(
    createHoverCard({
      kind: 'nested',
      delayMs: 120,
      render: () => (
        <>
          <span>Nested facts</span>
          <DeepAnchor />
        </>
      ),
    }),
  )
  return (
    <button {...anchor.actingProps} aria-pressed={isSelected} onClick={() => setIsSelected(true)}>
      Nested anchor
    </button>
  )
}

function DeepAnchor(): React.JSX.Element {
  const anchor = useHoverCard(
    createHoverCard({
      kind: 'enchantment',
      delayMs: 120,
      render: () => <span>Enchantment facts</span>,
    }),
  )
  return <button {...anchor.actingProps}>Enchantment anchor</button>
}

function CardHarness(): React.JSX.Element {
  const [isSelected, setIsSelected] = useState(false)
  const anchor = useHoverCard(
    createHoverCard({
      kind: 'item',
      delayMs: 260,
      render: () => (
        <>
          <NestedAnchor />
          <button data-tip="Nested hint">Hint anchor</button>
          <button>Card action</button>
        </>
      ),
    }),
  )
  return (
    <button {...anchor.actingProps} aria-pressed={isSelected} onClick={() => setIsSelected(true)}>
      Item anchor
    </button>
  )
}

it('keeps callers of the clear action out of hover updates', () => {
  vi.useFakeTimers()
  const renders = vi.fn()
  const { result } = renderHook(
    () => {
      renders()
      return useClearHoverCards()
    },
    {
      wrapper: ({ children }) => (
        <HoverCardProvider>
          <CardHarness />
          {children}
        </HoverCardProvider>
      ),
    },
  )
  renders.mockClear()
  fireEvent.mouseEnter(screen.getByText('Item anchor'))
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByText('Nested anchor')).toBeVisible()
  act(() => result.current())
  expect(screen.queryByText('Nested anchor')).toBeNull()
  expect(renders).not.toHaveBeenCalled()
})

const detailCardKinds = [
  'item',
  'augment',
  'enchantment',
  'quest',
  'set',
  'adventurePack',
  'questChain',
  'saga',
  'craftingSystem',
  'vendor',
  'event',
  'ability',
] as const

function DetailKindHarness({
  kind,
  children,
}: {
  kind: string
  children?: ReactNode
}): React.JSX.Element {
  const anchor = useHoverCard(
    createHoverCard({
      kind,
      delayMs: 0,
      render: () =>
        children ?? (
          <StructuredDetailCard
            variant="hover"
            kicker="Detail kind"
            name="A detail card"
            facts={[]}
            sections={[]}
          />
        ),
    }),
  )
  return <button {...anchor.actingProps}>Open {kind}</button>
}

it.each(detailCardKinds)('keeps the pin hint beside the kicker for %s cards', (kind) => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <DetailKindHarness kind={kind} />
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: `Open ${kind}` })
  fireEvent.mouseEnter(anchor)
  act(() => vi.runOnlyPendingTimers())
  const card = screen.getByRole('dialog')
  const kicker = within(card).getByText('Detail kind')
  const pinStatus = within(card).getByText('Alt to pin')
  expect(pinStatus.parentElement).toBe(card)
  expect(kicker.closest('.detail-card__kicker-row')).toBeInTheDocument()
  tapPinKey(anchor)
  expect(within(card).getByText(matchingFacts('Alt unpin', 'Esc close'))).toBeInTheDocument()
})

function WikiDetail({
  name,
  children,
}: {
  name?: string
  children?: ReactNode
}): React.JSX.Element {
  return (
    <StructuredDetailCard
      variant="hover"
      kicker="Item"
      name={name ?? 'Loading'}
      wikiLink={name ? { pageName: name } : undefined}
      facts={[]}
      sections={[]}
      cardFooter={children}
    />
  )
}

function renderWikiCard(detail: ReactNode): {
  anchor: HTMLElement
  card: HTMLElement
  open: ReturnType<typeof vi.fn>
} {
  vi.useFakeTimers()
  const open = vi.fn().mockReturnValue(null)
  vi.stubGlobal('open', open)
  render(
    <HoverCardProvider>
      <DetailKindHarness kind="item">{detail}</DetailKindHarness>
    </HoverCardProvider>,
  )
  const anchor = screen.getByText('Open item')
  fireEvent.mouseEnter(anchor)
  act(() => vi.runOnlyPendingTimers())
  return { anchor, card: screen.getByRole('dialog'), open }
}

it('opens W only for a single plain keystroke focused inside the pinned card', () => {
  const { anchor, card, open } = renderWikiCard(
    <WikiDetail name="Test item">
      <input />
      <button>Action</button>
    </WikiDetail>,
  )
  const action = screen.getByText('Action')
  act(() => action.focus())
  expect(fireEvent.keyDown(action, { key: 'w' })).toBe(true)
  tapPinKey(action)
  expect(card).toHaveFocus()
  for (const option of [
    { altKey: true },
    { ctrlKey: true },
    { metaKey: true },
    { isComposing: true },
    { repeat: true },
    { key: 'x' },
  ]) {
    expect(fireEvent.keyDown(card, { key: 'w', ...option })).toBe(true)
  }
  const field = screen.getByRole('textbox')
  act(() => field.focus())
  expect(fireEvent.keyDown(field, { key: 'w' })).toBe(true)
  act(() => anchor.focus())
  expect(fireEvent.keyDown(anchor, { key: 'w' })).toBe(true)
  expect(open).not.toHaveBeenCalled()
  act(() => action.focus())
  expect(fireEvent.keyDown(action, { key: 'W' })).toBe(false)
  expect(open).toHaveBeenCalledExactlyOnceWith(
    'https://ddowiki.com/page/Test_item',
    'ddowiki-compare',
    expect.stringContaining('popup=yes'),
  )
  tapPinKey(action)
  expect(fireEvent.keyDown(anchor, { key: 'w' })).toBe(true)
  expect(open).toHaveBeenCalledOnce()
})

it.each(['Child', undefined])(
  'uses only the top pinned card’s wiki page with child page %s',
  (name) => {
    const { card, open } = renderWikiCard(
      <WikiDetail name="Parent">
        <DetailKindHarness kind="nested">
          <WikiDetail name={name} />
        </DetailKindHarness>
      </WikiDetail>,
    )
    tapPinKey(document)
    const nested = screen.getByText('Open nested')
    act(() => nested.focus())
    tapPinKey(nested)
    act(() => vi.runOnlyPendingTimers())
    const child = screen.getAllByRole('dialog')[1]
    expect(child).toHaveFocus()
    expect(fireEvent.keyDown(child, { key: 'w' })).toBe(!name)
    expect(open.mock.calls.map(([url]) => url)).toEqual(
      name ? ['https://ddowiki.com/page/Child'] : [],
    )
    act(() => card.focus())
    expect(fireEvent.keyDown(card, { key: 'w' })).toBe(true)
    act(() => child.focus())
    fireEvent.keyDown(child, { key: 'Escape' })
    expect(nested).toHaveFocus()
    expect(fireEvent.keyDown(nested, { key: 'w' })).toBe(false)
    expect(open.mock.lastCall?.[0]).toBe('https://ddowiki.com/page/Parent')
  },
)

it('tracks the page as a pinned card loads, changes entity and loses its link', () => {
  function ChangingDetail(): React.JSX.Element {
    const [name, setName] = useState<string>()
    return (
      <WikiDetail name={name}>
        <button onClick={() => setName('First')}>Load</button>
        <button onClick={() => setName('Second')}>Change</button>
        <button onClick={() => setName(undefined)}>Clear</button>
      </WikiDetail>
    )
  }
  const { card, open } = renderWikiCard(<ChangingDetail />)
  tapPinKey(document)
  for (const [step, name] of [
    [null, null],
    ['Load', 'First'],
    ['Change', 'Second'],
    ['Clear', null],
  ] as const) {
    if (step) fireEvent.click(screen.getByText(step))
    expect(card.textContent?.includes('W wiki')).toBe(Boolean(name))
    expect(fireEvent.keyDown(card, { key: 'w' })).toBe(!name)
    expect(open.mock.calls.map(([url]) => url)).toEqual(
      name ? [`https://ddowiki.com/page/${name}`] : [],
    )
    open.mockClear()
  }
})

it('reserves the pin hint width on the shared kicker line', () => {
  const hoverCss = readFileSync('src/components/HoverCard/HoverCard.css', 'utf8')
  const detailCss = readFileSync('src/components/DetailCard/DetailCard.css', 'utf8')
  expect(hoverCss).toMatch(/\.hover-card \.detail-card\s*\{\s*--detail-card-pin-reserve:/)
  expect(hoverCss).toMatch(/\.hover-card__pin-status\s*\{[^}]*position:\s*absolute/)
  expect(detailCss).toMatch(
    /\.detail-card__kicker-row\s*\{[^}]*padding-inline-end:\s*var\(--detail-card-pin-reserve\)/,
  )
})

it('takes the pointer only in previews and cards fixed by a pin', () => {
  const hoverCss = readFileSync('src/components/HoverCard/HoverCard.css', 'utf8')
  const pointerEventsBySelector = Object.fromEntries(
    [...hoverCss.matchAll(/([^{}]+)\{[^{}]*pointer-events: (\w+);/g)].map(([, selector, value]) => [
      selector.trim(),
      value,
    ]),
  )
  expect(pointerEventsBySelector).toEqual({
    '.hover-card': 'none',
    '.hover-card--preview': 'auto',
    '.hover-card--pinned': 'auto',
    '.hover-card--released': 'auto',
    '.hover-card__pin-status': 'none',
  })
})

function renderOpenItemCard(isAnchorFocused = false): HTMLElement {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
    </HoverCardProvider>,
  )
  const itemAnchor = screen.getByRole('button', { name: 'Item anchor' })
  if (isAnchorFocused) act(() => itemAnchor.focus())
  fireEvent.mouseEnter(itemAnchor)
  act(() => vi.advanceTimersByTime(260))
  return itemAnchor
}

function focusWithNavigationKey(element: HTMLElement, key = 'Tab'): void {
  fireEvent.keyDown(document.activeElement ?? document, { key })
  act(() => element.focus())
}

it.each([
  { platform: 'MacIntel', pinHint: 'Option to pin' },
  { platform: 'Win32', pinHint: 'Alt to pin' },
  { platform: 'Linux x86_64', pinHint: 'Alt to pin' },
])('names the pin key as a $platform keyboard prints it', ({ platform, pinHint }) => {
  vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue(platform)
  renderOpenItemCard()
  expect(within(screen.getByRole('dialog')).getByText(pinHint)).toBeInTheDocument()
})

it('pins when Alt is released, not while it is held', () => {
  const anchor = renderOpenItemCard()
  fireEvent.keyDown(document, { key: 'Alt', altKey: true })
  fireEvent.keyDown(document, { key: 'Alt', altKey: true, repeat: true })
  expect(screen.getByRole('dialog')).not.toHaveClass('hover-card--pinned')
  fireEvent.keyUp(document, { key: 'Alt' })
  expect(screen.getByRole('dialog')).toHaveClass('hover-card--pinned')
  expect(anchor).toHaveAttribute('data-hover-card-pinned')
})

it.each([
  { gesture: 'T', send: () => fireEvent.keyDown(document, { key: 't' }) },
  {
    gesture: 'Alt with an arrow',
    send: () => {
      fireEvent.keyDown(document, { key: 'Alt', altKey: true })
      fireEvent.keyDown(document, { key: 'ArrowLeft', altKey: true })
      fireEvent.keyUp(document, { key: 'ArrowLeft', altKey: true })
      fireEvent.keyUp(document, { key: 'Alt' })
    },
  },
  {
    gesture: 'Option with a letter',
    send: () => {
      fireEvent.keyDown(document, { key: 'Alt', altKey: true })
      fireEvent.keyDown(document, { key: '†', altKey: true })
      fireEvent.keyUp(document, { key: '†', altKey: true })
      fireEvent.keyUp(document, { key: 'Alt' })
    },
  },
  {
    gesture: 'Alt with a click, then Alt repeating',
    send: () => {
      fireEvent.keyDown(document, { key: 'Alt', altKey: true })
      fireEvent.pointerDown(document.body, { altKey: true })
      fireEvent.keyDown(document, { key: 'Alt', altKey: true, repeat: true })
      fireEvent.keyUp(document, { key: 'Alt' })
    },
  },
  {
    gesture: 'Alt with the wheel',
    send: () => {
      fireEvent.keyDown(document, { key: 'Alt', altKey: true })
      fireEvent.wheel(document.body, { altKey: true })
      fireEvent.keyUp(document, { key: 'Alt' })
    },
  },
  {
    gesture: 'Alt with a key that only reports its release, as PrintScreen does on Windows',
    send: () => {
      fireEvent.keyDown(document, { key: 'Alt', altKey: true })
      fireEvent.keyUp(document, { key: 'PrintScreen', altKey: true })
      fireEvent.keyUp(document, { key: 'Alt' })
    },
  },
  ...[
    { key: 'Shift', held: { shiftKey: true } },
    { key: 'Control', held: { ctrlKey: true } },
    { key: 'Meta', held: { metaKey: true } },
  ].map(({ key, held }) => ({
    gesture: `Alt added to a held ${key}`,
    send: () => {
      fireEvent.keyDown(document, { key, ...held })
      fireEvent.keyDown(document, { key: 'Alt', altKey: true, ...held })
      fireEvent.keyUp(document, { key: 'Alt', ...held })
    },
  })),
  {
    gesture: 'Alt held while the window loses focus',
    send: () => {
      fireEvent.keyDown(document, { key: 'Alt', altKey: true })
      fireEvent.blur(window)
      fireEvent.keyUp(document, { key: 'Alt' })
    },
  },
  {
    gesture: 'an Alt release whose press the page never saw',
    send: () => fireEvent.keyUp(document, { key: 'Alt' }),
  },
])('keeps the pin state on $gesture', ({ send }) => {
  renderOpenItemCard()
  send()
  expect(screen.getByRole('dialog')).not.toHaveClass('hover-card--pinned')
  tapPinKey(document)
  send()
  expect(screen.getByRole('dialog')).toHaveClass('hover-card--pinned')
})

function fieldWithOpenCard(): HTMLElement {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
      <input aria-label="Search" />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Item anchor' }))
  act(() => vi.advanceTimersByTime(260))
  const search = screen.getByRole('textbox', { name: 'Search' })
  act(() => search.focus())
  return search
}

it.each([
  [true, true],
  [true, false],
  [false, true],
])(
  'leaves Alt to composition on press %s or release %s',
  (isPressComposing, isReleaseComposing) => {
    const search = fieldWithOpenCard()
    const isAllowed = fireEvent.keyDown(search, {
      key: 'Alt',
      altKey: true,
      isComposing: isPressComposing,
    })
    fireEvent.keyUp(search, { key: 'Alt', isComposing: isReleaseComposing })
    expect(screen.getByRole('dialog')).not.toHaveClass('hover-card--pinned')
    expect(search).toHaveFocus()
    if (isPressComposing) expect(isAllowed).toBe(true)
  },
)

it('pins and unpins when Alt is tapped in a field', () => {
  const search = fieldWithOpenCard()
  tapPinKey(search)
  const card = screen.getByRole('dialog')
  expect(card).toHaveClass('hover-card--pinned')
  act(() => search.focus())
  tapPinKey(search)
  expect(card).toHaveClass('hover-card--released')
  expect(screen.getByRole('button', { name: 'Item anchor' })).toHaveFocus()
})

it.each([
  { cardState: 'open', hoveredMs: 260 },
  { cardState: 'pending', hoveredMs: 20 },
])('keeps Alt from the browser menu while a card is $cardState, not before', ({ hoveredMs }) => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
    </HoverCardProvider>,
  )
  const isAltKeptFromBrowser = (): boolean[] => [
    !fireEvent.keyDown(document, { key: 'Alt', altKey: true }),
    !fireEvent.keyUp(document, { key: 'Alt' }),
  ]
  expect(isAltKeptFromBrowser()).toEqual([false, false])
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Item anchor' }))
  act(() => vi.advanceTimersByTime(hoveredMs))
  expect(isAltKeptFromBrowser()).toEqual([true, true])
})

function stubAnimationFrames(): FrameRequestCallback[] {
  const frames: FrameRequestCallback[] = []
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.push(callback)
    return frames.length
  })
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  return frames
}

function PrefetchAnchor({
  name,
  prefetch,
  isReady,
}: {
  name: string
  prefetch: () => Promise<unknown>
  isReady?: () => boolean
}): React.JSX.Element {
  const anchor = useHoverCard(
    createHoverCard({
      kind: 'item',
      delayMs: 260,
      prefetch,
      isReady,
      render: () => `${name} details`,
    }),
  )
  return <button {...anchor.actingProps}>{name}</button>
}

it('starts prefetch on hover and waits for both data and the open delay', async () => {
  vi.useFakeTimers()
  let finishPrefetch!: () => void
  const prefetch = vi.fn(() => new Promise<void>((resolve) => (finishPrefetch = resolve)))
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="First" prefetch={prefetch} />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'First' }))
  expect(prefetch).not.toHaveBeenCalled()
  await act(async () => vi.advanceTimersByTime(79))
  expect(prefetch).not.toHaveBeenCalled()
  await act(async () => vi.advanceTimersByTime(1))
  expect(prefetch).toHaveBeenCalledOnce()
  await act(async () => vi.advanceTimersByTime(260))
  expect(screen.queryByRole('dialog')).toBeNull()
  await act(async () => finishPrefetch())
  expect(screen.getByRole('dialog')).toHaveTextContent('First details')
})

it('cancels prefetch when pointer intent ends before 80 ms', async () => {
  vi.useFakeTimers()
  const prefetch = vi.fn(() => Promise.resolve())
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="Brief" prefetch={prefetch} />
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Brief' })
  fireEvent.mouseEnter(anchor)
  await act(async () => vi.advanceTimersByTime(79))
  fireEvent.mouseLeave(anchor)
  await act(async () => vi.advanceTimersByTime(1000))
  expect(prefetch).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it.each(['loaded', 'loading'] as const)(
  'pins a pointer-hovered %s pending card on Alt',
  async (state) => {
    vi.useFakeTimers()
    let finishPrefetch!: () => void
    const prefetch = vi.fn(() => new Promise<void>((resolve) => (finishPrefetch = resolve)))
    render(
      <HoverCardProvider>
        <PrefetchAnchor name="Pointer" prefetch={prefetch} />
        <PrefetchAnchor name="Neighbor" prefetch={() => Promise.resolve()} />
      </HoverCardProvider>,
    )
    const anchor = screen.getByRole('button', { name: 'Pointer' })
    fireEvent.mouseEnter(anchor)
    await act(async () => vi.advanceTimersByTime(20))
    tapPinKey(document)
    expect(prefetch).toHaveBeenCalledOnce()
    fireEvent.mouseLeave(anchor)
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Neighbor' }))
    if (state === 'loaded') await act(async () => finishPrefetch())
    else await act(async () => vi.advanceTimersByTime(600))
    const card = screen.getByRole('dialog')
    expect(card).toHaveClass('hover-card--pinned')
    expect(card).toHaveTextContent('Pointer details')
    expect(screen.getByRole('dialog')).toBe(card)
  },
)

it.each(['Escape', 'movement', 'movement after returning focus', 'window exit'])(
  'dismisses a released card on %s before its loading frame appears',
  async (dismissal) => {
    vi.useFakeTimers()
    let finish!: () => void
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    render(
      <HoverCardProvider>
        <PrefetchAnchor name="Slow" prefetch={() => pending} />
      </HoverCardProvider>,
    )
    const anchor = screen.getByRole('button')
    if (dismissal === 'movement after returning focus') act(() => anchor.focus())
    fireEvent.mouseEnter(anchor)
    tapPinKey(document)
    fireEvent.mouseLeave(anchor)
    tapPinKey(document)
    if (dismissal === 'Escape') fireEvent.keyDown(document, { key: 'Escape' })
    else if (dismissal === 'window exit') fireEvent.mouseLeave(document.documentElement)
    else fireEvent.mouseMove(document.body)
    await act(async () => finish())
    expect(screen.queryByRole('dialog')).toBeNull()
  },
)

it.each(['pending', 'loading', 'loaded'])(
  'unpins a %s card through the end of prefetch',
  async (stage) => {
    vi.useFakeTimers()
    let resolve!: () => void
    const promise = new Promise<void>((finish) => {
      resolve = finish
    })
    render(
      <HoverCardProvider>
        <PrefetchAnchor name="Slow" prefetch={() => promise} />
      </HoverCardProvider>,
    )
    fireEvent.mouseEnter(screen.getByRole('button'))
    tapPinKey(document)
    if (stage !== 'pending') {
      await act(async () => vi.advanceTimersByTime(600))
      expect(screen.getByRole('dialog')).toHaveClass('hover-card--pinned')
    }
    fireEvent.mouseLeave(screen.getByRole('button'))
    if (stage === 'loaded') await act(async () => resolve())
    tapPinKey(document)
    if (stage !== 'loaded') await act(async () => resolve())
    expect(screen.getByRole('dialog')).not.toHaveClass('hover-card--pinned')
    fireEvent.mouseMove(document.body)
    expect(screen.queryByRole('dialog')).toBeNull()
  },
)

it.each(['Escape', 'outside mousedown', 'anchor removal'] as const)(
  'dismisses a pointer card pinned during prefetch on %s',
  async (dismissal) => {
    vi.useFakeTimers()
    let finishPrefetch!: () => void
    const prefetch = vi.fn(() => new Promise<void>((resolve) => (finishPrefetch = resolve)))
    const view = render(
      <HoverCardProvider>
        <PrefetchAnchor name="Pending" prefetch={prefetch} />
      </HoverCardProvider>,
    )
    const anchor = screen.getByRole('button', { name: 'Pending' })
    fireEvent.mouseEnter(anchor)
    await act(async () => vi.advanceTimersByTime(20))
    tapPinKey(document)
    expect(prefetch).toHaveBeenCalledOnce()
    if (dismissal === 'Escape') {
      const escape = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      })
      document.dispatchEvent(escape)
      expect(escape.defaultPrevented).toBe(true)
    } else if (dismissal === 'outside mousedown') fireEvent.mouseDown(document.body)
    else view.rerender(<HoverCardProvider>{null}</HoverCardProvider>)
    fireEvent.mouseLeave(anchor)
    await act(async () => finishPrefetch())
    await act(async () => vi.advanceTimersByTime(1000))
    expect(screen.queryByRole('dialog')).toBeNull()
  },
)

it('opens a slow prefetch in its loading state 600 ms after the delay', async () => {
  vi.useFakeTimers()
  const prefetch = (): Promise<void> => new Promise<void>(() => {})
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="Slow" prefetch={prefetch} />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Slow' }))
  await act(async () => vi.advanceTimersByTime(859))
  expect(screen.queryByRole('dialog')).toBeNull()
  await act(async () => vi.advanceTimersByTime(1))
  expect(screen.getByRole('dialog')).toHaveTextContent('Slow details')
})

it('opens an errored prefetch once the delay has elapsed', async () => {
  vi.useFakeTimers()
  const prefetch = (): Promise<never> => Promise.reject(new Error('Request failed'))
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="Error" prefetch={prefetch} />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Error' }))
  await act(async () => vi.advanceTimersByTime(259))
  expect(screen.queryByRole('dialog')).toBeNull()
  await act(async () => vi.advanceTimersByTime(1))
  expect(screen.getByRole('dialog')).toHaveTextContent('Error details')
})

it('prefetches related content after intent dwell when the card itself is cached', async () => {
  vi.useFakeTimers()
  const prefetch = vi.fn(() => Promise.resolve())
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="Cached item" prefetch={prefetch} isReady={() => true} />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Cached item' }))
  await act(async () => vi.advanceTimersByTime(79))
  expect(prefetch).not.toHaveBeenCalled()
  await act(async () => vi.advanceTimersByTime(1))
  expect(prefetch).toHaveBeenCalledOnce()
  expect(screen.queryByRole('dialog')).toBeNull()
  await act(async () => vi.advanceTimersByTime(180))
  expect(screen.getByRole('dialog')).toHaveTextContent('Cached item details')
})

it('opens cached data at the normal delay and skips that delay for a nearby card', async () => {
  vi.useFakeTimers()
  const prefetch = vi.fn(() => Promise.resolve())
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="First" prefetch={prefetch} />
      <PrefetchAnchor name="Second" prefetch={prefetch} />
    </HoverCardProvider>,
  )
  const first = screen.getByRole('button', { name: 'First' })
  const second = screen.getByRole('button', { name: 'Second' })
  fireEvent.mouseEnter(first)
  await act(async () => vi.advanceTimersByTime(259))
  expect(screen.queryByRole('dialog')).toBeNull()
  await act(async () => vi.advanceTimersByTime(1))
  expect(screen.getByRole('dialog')).toHaveTextContent('First details')
  fireEvent.mouseLeave(first)
  fireEvent.mouseEnter(second)
  await act(async () => vi.advanceTimersByTime(79))
  expect(screen.queryByRole('dialog')).toBeNull()
  await act(async () => vi.advanceTimersByTime(1))
  expect(screen.getByRole('dialog')).toHaveTextContent('Second details')
  fireEvent.mouseLeave(second)
  await act(async () => vi.advanceTimersByTime(301))
  fireEvent.mouseEnter(first)
  await act(async () => vi.advanceTimersByTime(0))
  expect(screen.queryByRole('dialog')).toBeNull()
  await act(async () => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toHaveTextContent('First details')
  expect(prefetch).toHaveBeenCalledTimes(3)
})

it('swaps to an already cached neighbor without a prefetch or intent dwell', async () => {
  vi.useFakeTimers()
  const prefetch = vi.fn(() => Promise.resolve())
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="First" prefetch={prefetch} />
      <PrefetchAnchor name="Cached" prefetch={prefetch} isReady={() => true} />
    </HoverCardProvider>,
  )
  const first = screen.getByRole('button', { name: 'First' })
  fireEvent.mouseEnter(first)
  await act(async () => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toHaveTextContent('First details')
  fireEvent.mouseLeave(first)
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Cached' }))
  await act(async () => vi.advanceTimersByTime(0))
  expect(screen.getByRole('dialog')).toHaveTextContent('Cached details')
  expect(prefetch).toHaveBeenCalledOnce()
})

it('prefetches navigation focus but ignores programmatic focus', async () => {
  vi.useFakeTimers()
  const prefetch = vi.fn(() => Promise.resolve())
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="Focused" prefetch={prefetch} />
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Focused' })
  act(() => anchor.focus())
  expect(prefetch).not.toHaveBeenCalled()
  act(() => anchor.blur())
  focusWithNavigationKey(anchor)
  await act(async () => vi.advanceTimersByTime(80))
  expect(prefetch).toHaveBeenCalledOnce()
  await act(async () => vi.advanceTimersByTime(180))
  expect(screen.getByRole('dialog')).toHaveTextContent('Focused details')
})

it('pins a pending prefetched card as soon as its data is ready', async () => {
  vi.useFakeTimers()
  let finishPrefetch!: () => void
  const prefetch = vi.fn(() => new Promise<void>((resolve) => (finishPrefetch = resolve)))
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="Pinned" prefetch={prefetch} />
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Pinned' })
  act(() => anchor.focus())
  tapPinKey(anchor)
  await act(async () => vi.advanceTimersByTime(0))
  expect(screen.queryByRole('dialog')).toBeNull()
  await act(async () => finishPrefetch())
  expect(screen.getByRole('dialog')).toHaveClass('hover-card--pinned')
})

it('ignores a prefetched response after its anchor has been left', async () => {
  vi.useFakeTimers()
  let finishPrefetch!: () => void
  const prefetch = (): Promise<void> => new Promise<void>((resolve) => (finishPrefetch = resolve))
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="Left" prefetch={prefetch} />
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Left' })
  fireEvent.mouseEnter(anchor)
  await act(async () => vi.advanceTimersByTime(80))
  fireEvent.mouseLeave(anchor)
  await act(async () => {
    finishPrefetch()
    vi.advanceTimersByTime(1000)
  })
  expect(screen.queryByRole('dialog')).toBeNull()
})

it.each([
  'Tab',
  'ArrowDown',
  'ArrowUp',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
])('opens on focus caused by %s', (key) => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Item anchor' })
  fireEvent.keyDown(document, { key })
  act(() => anchor.focus())
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

it('opens on focus caused by Shift+Tab', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Item anchor' })
  fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
  act(() => anchor.focus())
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

it('keeps native navigation focus eligible until React handles it after a microtask', async () => {
  vi.useFakeTimers()
  function DeferredFocusAnchor(): React.JSX.Element {
    const { actingProps: hover } = useHoverCard(
      createHoverCard({ kind: 'item', delayMs: 0, render: () => 'Card details' }),
    )
    return (
      <button
        onFocus={(event) => {
          const anchor = event.currentTarget
          queueMicrotask(() =>
            hover.onFocus({
              target: anchor,
              currentTarget: anchor,
            } as unknown as React.FocusEvent<HTMLElement>),
          )
        }}
      >
        Deferred anchor
      </button>
    )
  }
  render(
    <HoverCardProvider>
      <DeferredFocusAnchor />
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Deferred anchor' })
  fireEvent.keyDown(document, { key: 'Tab' })
  act(() => anchor.focus())
  await Promise.resolve()
  act(() => vi.runOnlyPendingTimers())
  expect(screen.getByRole('dialog')).toHaveTextContent('Card details')
})

it('ignores focus without navigation, including delayed focus after a key and focus after Escape', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
      <CardHarness />
      <button>Other control</button>
    </HoverCardProvider>,
  )
  const [firstAnchor, secondAnchor] = screen.getAllByRole('button', { name: 'Item anchor' })
  const otherControl = screen.getByRole('button', { name: 'Other control' })
  act(() => firstAnchor.focus())
  act(() => vi.advanceTimersByTime(260))
  expect(screen.queryByRole('dialog')).toBeNull()

  fireEvent.keyDown(firstAnchor, { key: 'ArrowDown' })
  act(() => otherControl.focus())
  act(() => secondAnchor.focus())
  act(() => vi.advanceTimersByTime(260))
  expect(screen.queryByRole('dialog')).toBeNull()

  fireEvent.keyDown(secondAnchor, { key: 'Tab' })
  act(() => vi.advanceTimersByTime(0))
  act(() => firstAnchor.focus())
  act(() => vi.advanceTimersByTime(260))
  expect(screen.queryByRole('dialog')).toBeNull()

  fireEvent.keyDown(firstAnchor, { key: 'ArrowDown' })
  fireEvent.keyDown(firstAnchor, { key: 'Escape' })
  act(() => secondAnchor.focus())
  act(() => vi.advanceTimersByTime(260))
  expect(screen.queryByRole('dialog')).toBeNull()

  act(() => otherControl.focus())
  fireEvent.keyDown(otherControl, { key: 'Tab' })
  fireEvent.pointerDown(firstAnchor)
  act(() => firstAnchor.focus())
  act(() => vi.advanceTimersByTime(260))
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('opens from focus after the pointer delay, switches anchors, and pins with Alt', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
      <CardHarness />
    </HoverCardProvider>,
  )
  const [firstAnchor, secondAnchor] = screen.getAllByRole('button', { name: 'Item anchor' })
  focusWithNavigationKey(firstAnchor)
  act(() => vi.advanceTimersByTime(259))
  expect(screen.queryByRole('dialog')).toBeNull()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  focusWithNavigationKey(secondAnchor)
  expect(screen.queryByRole('dialog')).toBeNull()
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  tapPinKey(secondAnchor)
  act(() => vi.runOnlyPendingTimers())
  expect(secondAnchor).toHaveAttribute('data-hover-card-pinned')
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(secondAnchor).toHaveFocus()
})

function expectReopenOnMouseReturn(
  anchor: HTMLElement,
  role: 'dialog' | 'tooltip',
  delayMs: number,
): void {
  fireEvent.keyDown(anchor, { key: 'Escape' })
  expect(screen.queryByRole(role)).toBeNull()
  fireEvent.mouseMove(anchor)
  tapPinKey(anchor)
  act(() => vi.advanceTimersByTime(520))
  expect(screen.queryByRole(role)).toBeNull()
  fireEvent.mouseLeave(anchor)
  expect(anchor).toHaveFocus()
  fireEvent.mouseEnter(anchor)
  act(() => vi.advanceTimersByTime(delayMs - 1))
  expect(screen.queryByRole(role)).toBeNull()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.getByRole(role)).toBeInTheDocument()
}

it('reopens a dismissed focus card on first mouse entry or returning focus', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
      <button>Next control</button>
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Item anchor' })
  focusWithNavigationKey(anchor)
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()

  fireEvent.keyDown(anchor, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(anchor).toHaveFocus()
  fireEvent.mouseEnter(anchor)
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()

  act(() => screen.getByRole('button', { name: 'Next control' }).focus())
  expect(screen.queryByRole('dialog')).toBeNull()
  focusWithNavigationKey(anchor)
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

it.each(['pinned', 'disconnected'])(
  'keeps a pointer-opened control card at the row’s left edge when %s before placement',
  (state) => {
    vi.useFakeTimers()
    const { result: control } = renderHook(() => useHoverCardControl({ isRow: true }), {
      wrapper: HoverCardProvider,
    })
    const row = render(
      <div role="option" aria-selected="false">
        Strength
      </div>,
    )
    const anchor = screen.getByRole('option')
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 200, 240, 30))
    act(() =>
      control.current.show(
        anchor,
        createHoverCard({ kind: 'option', delayMs: 120, render: () => 'Row details' }),
        { openedBy: 'pointer' },
      ),
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    if (state === 'pinned') tapPinKey(document)
    else {
      row.unmount()
      act(() => vi.advanceTimersByTime(120))
    }
    const card = screen.getByRole('dialog')
    if (state === 'pinned') expect(card).toHaveClass('hover-card--pinned')
    expect(card).toHaveStyle({ left: '100px', top: '236px' })
  },
)

it('reports navigation focus to a list control only after keyboard navigation', async () => {
  const focus = vi.fn()
  function Options(): React.JSX.Element {
    const { isNavigationFocus } = useHoverCardControl()
    return (
      <div onFocus={(event) => focus(event.target, isNavigationFocus(event.target))}>
        <button>First</button>
        <button>Next</button>
      </div>
    )
  }
  render(
    <HoverCardProvider>
      <Options />
    </HoverCardProvider>,
  )
  const [first, next] = screen.getAllByRole('button')
  act(() => first.focus())
  expect(focus).toHaveBeenLastCalledWith(first, false)
  await userEvent.tab()
  expect(focus).toHaveBeenLastCalledWith(next, true)
})

it('keeps a dismissed focus card closed when the control shows the same anchor again', () => {
  vi.useFakeTimers()
  const { result: control } = renderHook(() => useHoverCardControl(), {
    wrapper: ({ children }) => (
      <HoverCardProvider>
        <div role="option" aria-selected="false">
          Strength
        </div>
        {children}
      </HoverCardProvider>
    ),
  })
  const anchor = screen.getByRole('option')
  function showOption(): void {
    act(() =>
      control.current.show(
        anchor,
        createHoverCard({ kind: 'option', delayMs: 120, render: () => 'Option details' }),
        { openedBy: 'focus' },
      ),
    )
    act(() => vi.advanceTimersByTime(120))
  }
  showOption()
  expect(screen.getByRole('dialog')).toHaveTextContent('Option details')
  act(() => expect(control.current.dismiss()).toBe(true))
  expect(screen.queryByRole('dialog')).toBeNull()
  showOption()
  expect(screen.queryByRole('dialog')).toBeNull()
})

function renderLedgerCard(anchor: 'row' | 'name'): HTMLElement {
  vi.useFakeTimers()
  const rows = [{ id: 1, name: 'Belt' }]
  render(
    <HoverCardProvider>
      <LedgerTable
        columns={[
          {
            key: 'name',
            label: 'Name',
            minWidth: 120,
            sortValue: (row) => row.name,
            isPrimary: true,
            render: (row, cell) => <span {...cell?.nameProps}>{row.name}</span>,
          },
        ]}
        rowCount={rows.length}
        rowAt={(index) => rows[index]}
        rowKey={(row) => row.id}
        {...(anchor === 'row' ? { onRowActivate: vi.fn() } : { rowDisclosure: () => null })}
        hoverCard={(row) => createHoverCard({ kind: 'item', delayMs: 260, render: () => row.name })}
        isVirtualized={false}
      />
    </HoverCardProvider>,
  )
  return screen.getByRole('row', { name: 'Belt' })
}

it.each(['row hover', 'name hover', 'name click'])(
  'dismisses a card opened by %s on a focused anchor when the pointer moves away',
  (opening) => {
    const row = renderLedgerCard(opening === 'row hover' ? 'row' : 'name')
    const name = within(row).getByText('Belt')
    act(() => row.focus())
    if (opening === 'name click') clickWithMouse(name)
    else if (opening === 'name hover') moveMouse(row, name)
    else fireEvent.mouseEnter(row)
    act(() => vi.advanceTimersByTime(260))
    const card = screen.getByRole('dialog')
    tapPinKey(row)
    expect(card).toHaveFocus()
    fireEvent.mouseLeave(opening === 'row hover' ? row : name)
    tapPinKey(card)
    expect(row).toHaveFocus()
    expect(card).toHaveTextContent('Alt to pin')
    fireEvent.mouseMove(document.body)
    expect(card).not.toBeInTheDocument()
  },
)

it.each(['blur', 'Escape'])(
  'keeps %s dismissal for a mouse-opened card on a focused anchor',
  (dismissal) => {
    const row = renderLedgerCard('name')
    act(() => row.focus())
    moveMouse(row, within(row).getByText('Belt'))
    const card = screen.getByRole('dialog')
    tapPinKey(row)
    expect(card).toHaveFocus()
    tapPinKey(card)
    expect(row).toHaveFocus()
    expect(card).toBeInTheDocument()
    expect(card).toHaveTextContent('Alt to pin')
    if (dismissal === 'blur') act(() => row.blur())
    else {
      fireEvent.keyDown(row, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
      tapPinKey(row)
      act(() => vi.runOnlyPendingTimers())
    }
    expect(screen.queryByRole('dialog')).toBeNull()
  },
)

it('reopens the name’s card when the mouse returns from elsewhere in the focused row', () => {
  const row = renderLedgerCard('name')
  const name = within(row).getByText('Belt')
  act(() => row.focus())
  moveMouse(row, name)
  expect(screen.getByRole('dialog')).toHaveTextContent('Belt')
  fireEvent.keyDown(row, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  moveMouse(name, row)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(row).toHaveFocus()
  moveMouse(row, name)
  expect(screen.getByRole('dialog')).toHaveTextContent('Belt')
})

it('closes a card before leaving a focused ledger row, including pointer-opened cards', () => {
  const row = renderLedgerCard('row')
  const header = screen.getByRole('columnheader', { name: 'Name' })
  act(() => row.focus())
  fireEvent.mouseEnter(row)
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()

  expectReopenOnMouseReturn(row, 'dialog', 260)
  fireEvent.keyDown(row, { key: 'Escape' })
  expect(row).toHaveFocus()
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.mouseLeave(row)
  act(() => header.focus())
  focusWithNavigationKey(row, 'ArrowDown')
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()

  fireEvent.mouseLeave(row)
  act(() => header.focus())
  fireEvent.mouseEnter(row)
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  fireEvent.keyDown(header, { key: 'Escape' })
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  focusWithNavigationKey(row, 'ArrowDown')
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  fireEvent.keyDown(row, { key: 'Escape' })
  expect(row).toHaveFocus()
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.keyDown(row, { key: 'Escape' })
  expect(row).toHaveFocus()
  fireEvent.mouseLeave(row)
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('pops pointer-opened cards and hints while focus stays elsewhere in a detail pane', () => {
  vi.useFakeTimers()
  const onEscape = vi.fn()
  render(
    <HoverCardProvider>
      <section data-detail-pane="">
        <button onKeyDown={onEscape}>Pane control</button>
        <CardHarness />
      </section>
    </HoverCardProvider>,
  )
  const control = screen.getByRole('button', { name: 'Pane control' })
  act(() => control.focus())
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Item anchor' }))
  act(() => vi.advanceTimersByTime(260))
  const itemCard = screen.getByRole('dialog')
  fireEvent.mouseOver(screen.getByRole('button', { name: 'Hint anchor' }))
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('tooltip')).toBeInTheDocument()

  fireEvent.keyDown(control, { key: 'Escape' })
  expect(screen.queryByRole('tooltip')).toBeNull()
  expect(itemCard).toBeInTheDocument()
  expect(onEscape).toHaveBeenCalledOnce()
  expect(onEscape.mock.calls[0][0].defaultPrevented).toBe(true)
  expect(control).toHaveFocus()

  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Nested anchor' }))
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getAllByRole('dialog')).toHaveLength(2)

  fireEvent.keyDown(control, { key: 'Escape' })
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  expect(itemCard).toBeInTheDocument()
  expect(onEscape).toHaveBeenCalledOnce()

  fireEvent.keyDown(control, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(onEscape).toHaveBeenCalledOnce()
  expect(control).toHaveFocus()

  const itemAnchor = screen.getByRole('button', { name: 'Item anchor' })
  fireEvent.mouseLeave(itemAnchor)
  fireEvent.mouseEnter(itemAnchor)
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  fireEvent.mouseLeave(itemAnchor)
  expect(screen.queryByRole('dialog')).toBeNull()

  fireEvent.keyDown(control, { key: 'Escape' })
  expect(onEscape).toHaveBeenCalledTimes(2)
})

it('closes a focused header hint while one Escape cancels its keyboard move', async () => {
  const escapeFlags: boolean[] = []
  const rows = [{ id: 1, name: 'Belt' }]
  render(
    <HoverCardProvider>
      <section
        data-detail-pane=""
        onKeyDown={(event) => {
          if (event.key === 'Escape') escapeFlags.push(event.defaultPrevented)
        }}
      >
        <LedgerTable
          columns={[
            {
              key: 'name',
              label: 'Name',
              minWidth: 120,
              sortValue: (row) => row.name,
              render: (row) => row.name,
            },
            {
              key: 'type',
              label: 'Type',
              minWidth: 120,
              sortValue: (row) => row.name,
              render: () => 'Equipment',
            },
          ]}
          rowCount={rows.length}
          rowAt={(index) => rows[index]}
          rowKey={(row) => row.id}
          onRowActivate={vi.fn()}
          isVirtualized={false}
        />
      </section>
    </HoverCardProvider>,
  )
  screen.getAllByRole('columnheader').forEach((header, index) => {
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: index * 100, y: 0, width: 100, height: 30 }),
    )
  })
  const typeHeader = screen.getByRole('columnheader', { name: 'Type' })
  focusWithNavigationKey(typeHeader)
  expect(await screen.findByRole('tooltip')).toBeInTheDocument()
  await userEvent.keyboard('m')
  await waitFor(() => expect(typeHeader).toHaveClass('ledger-header-cell--dragging'))
  await new Promise<void>((resolve) => setTimeout(resolve, 0))
  await userEvent.keyboard('{ArrowRight}')
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('tooltip')).toBeNull()
  await waitFor(() => expect(typeHeader).not.toHaveClass('ledger-header-cell--dragging'))
  expect(escapeFlags).toEqual([true])
  await userEvent.keyboard('{Escape}')
  expect(escapeFlags).toEqual([true, false])
})

it('lets Escape through a detail pane while a focus-opened card is only pending, and swallows it outside', () => {
  vi.useFakeTimers()
  const onPaneEscape = vi.fn()
  const onListEscape = vi.fn()
  render(
    <HoverCardProvider>
      <section data-detail-pane="" onKeyDown={onPaneEscape}>
        <CardHarness />
      </section>
      <section onKeyDown={onListEscape}>
        <CardHarness />
      </section>
    </HoverCardProvider>,
  )
  const [paneAnchor, listAnchor] = screen.getAllByRole('button', { name: 'Item anchor' })

  focusWithNavigationKey(paneAnchor)
  act(() => vi.advanceTimersByTime(100))
  fireEvent.keyDown(paneAnchor, { key: 'Escape' })
  expect(onPaneEscape).toHaveBeenCalledOnce()
  act(() => vi.advanceTimersByTime(500))
  expect(screen.queryByRole('dialog')).toBeNull()

  focusWithNavigationKey(listAnchor)
  act(() => vi.advanceTimersByTime(100))
  fireEvent.keyDown(listAnchor, { key: 'Escape' })
  expect(onListEscape).not.toHaveBeenCalled()
  act(() => vi.advanceTimersByTime(500))
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('leaves Escape to an input inside a detail pane', () => {
  vi.useFakeTimers()
  const onEscape = vi.fn()
  render(
    <HoverCardProvider>
      <section data-detail-pane="">
        <input aria-label="Pane input" onKeyDown={onEscape} />
        <CardHarness />
      </section>
    </HoverCardProvider>,
  )
  const input = screen.getByRole('textbox', { name: 'Pane input' })
  act(() => input.focus())
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Item anchor' }))
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()

  fireEvent.keyDown(input, { key: 'Escape' })

  expect(onEscape).toHaveBeenCalledOnce()
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

it('moves focus from an unrelated link into a pinned card and back to its anchor on Escape', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <a href="/">Navigation</a>
      <CardHarness />
    </HoverCardProvider>,
  )
  const navigation = screen.getByRole('link', { name: 'Navigation' })
  const anchor = screen.getByRole('button', { name: 'Item anchor' })
  act(() => navigation.focus())
  fireEvent.mouseEnter(anchor)
  act(() => vi.advanceTimersByTime(260))
  tapPinKey(navigation)
  const pinnedCard = screen.getByRole('dialog')
  expect(anchor).toHaveAttribute('data-hover-card-pinned')
  expect(pinnedCard).toHaveAttribute('tabindex', '-1')
  expect(pinnedCard).toHaveFocus()
  expect(readFileSync('src/index.css', 'utf8')).toContain(
    ':focus-visible,\n[data-hover-card-pinned] {\n  outline: ',
  )
  expect(readFileSync('src/components/HoverCard/HoverCard.css', 'utf8')).toContain(
    '.hover-card--pinned:focus {\n  outline: 2px solid transparent;',
  )
  const cardAction = screen.getByRole('button', { name: 'Card action' })
  act(() => cardAction.focus())
  fireEvent.keyDown(cardAction, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(anchor).toHaveFocus()
  act(() => vi.runOnlyPendingTimers())
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('keeps Tab and Shift+Tab inside a pinned card with two controls', async () => {
  function TwoControlCard(): React.JSX.Element {
    const anchor = useHoverCard(
      createHoverCard({
        kind: 'item',
        delayMs: 0,
        render: () => (
          <>
            <a href="/first">First link</a>
            <button>Last action</button>
          </>
        ),
      }),
    )
    return <button {...anchor.actingProps}>Card anchor</button>
  }

  render(
    <HoverCardProvider>
      <TwoControlCard />
      <button>Outside action</button>
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Card anchor' })
  anchor.focus()
  tapPinKey(anchor)
  await waitFor(() => expect(screen.getAllByRole('dialog')[0]).toHaveClass('hover-card--pinned'))
  const card = screen.getByRole('dialog')
  const firstLink = screen.getByRole('link', { name: 'First link' })
  const lastAction = screen.getByRole('button', { name: 'Last action' })
  expect(card).toHaveFocus()

  await userEvent.tab()
  expect(firstLink).toHaveFocus()
  await userEvent.tab()
  expect(lastAction).toHaveFocus()
  await userEvent.tab()
  expect(firstLink).toHaveFocus()
  await userEvent.tab({ shift: true })
  expect(lastAction).toHaveFocus()
  card.focus()
  await userEvent.tab({ shift: true })
  expect(lastAction).toHaveFocus()
})

it('keeps focus on a pinned card root when it has no focusable controls', async () => {
  function EmptyCard(): React.JSX.Element {
    const anchor = useHoverCard(
      createHoverCard({ kind: 'item', delayMs: 0, render: () => <p>No actions</p> }),
    )
    return <button {...anchor.actingProps}>Empty card anchor</button>
  }

  render(
    <HoverCardProvider>
      <EmptyCard />
      <button>Outside action</button>
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Empty card anchor' })
  anchor.focus()
  tapPinKey(anchor)
  await waitFor(() => expect(screen.getAllByRole('dialog')[0]).toHaveClass('hover-card--pinned'))
  const card = screen.getByRole('dialog')
  expect(card).toHaveFocus()
  await userEvent.tab()
  expect(card).toHaveFocus()
  await userEvent.tab({ shift: true })
  expect(card).toHaveFocus()
})

it('tabs to show-more inside a pinned card and toggles every entry', async () => {
  function ExpandableCard(): React.JSX.Element {
    const anchor = useHoverCard(
      createHoverCard({
        kind: 'item',
        delayMs: 0,
        render: () => (
          <StructuredDetailCard
            variant="hover"
            kicker="Item"
            name="Item"
            facts={[]}
            sections={[
              detailCardSection({
                key: 'description',
                heading: 'Enchantments',
                entries: ['First', 'Second', 'Third'],
                FullView: ({ entries }) => (
                  <>
                    {entries.map((entry) => (
                      <div key={entry}>{entry}</div>
                    ))}
                  </>
                ),
                briefEntryLimit: 1,
              }),
            ]}
          />
        ),
      }),
    )
    return <button {...anchor.actingProps}>Item anchor</button>
  }
  render(
    <HoverCardProvider>
      <ExpandableCard />
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Item anchor' })
  anchor.focus()
  tapPinKey(anchor)
  const card = await screen.findByRole('dialog')
  await waitFor(() => expect(card).toHaveClass('hover-card--pinned'))
  await waitFor(() => expect(card).toHaveFocus())
  const more = screen.getByRole('button', { name: '+2 more' })
  await userEvent.tab()
  expect(more).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  expect(screen.getByText('Third')).toBeInTheDocument()
  expect(more).toHaveTextContent('Show less')
  await userEvent.click(more)
  expect(screen.queryByText('Third')).toBeNull()
})

it.each(['Escape', 'blur'])('returns focus on every unpin and closes on %s', async (dismissal) => {
  render(
    <HoverCardProvider>
      <CardHarness />
    </HoverCardProvider>,
  )
  const anchor = screen.getByText('Item anchor')
  anchor.focus()
  tapPinKey(anchor)
  const card = await screen.findByRole('dialog')
  for (let cycle = 0; cycle < 3; cycle++) {
    expect(card).toHaveFocus()
    await userEvent.tab({ shift: true })
    expect(screen.getByText('Card action')).toHaveFocus()
    tapPinKey(document.activeElement!)
    expect(card).not.toHaveClass('hover-card--pinned')
    expect(anchor).toHaveFocus()
    expect(card).toHaveTextContent('Alt to pin')
    if (cycle < 2) tapPinKey(anchor)
  }
  if (dismissal === 'blur') act(() => anchor.blur())
  else fireEvent.keyDown(anchor, { key: 'Escape' })
  expect(card).not.toBeInTheDocument()
})

it.each(['Tab', 'Enter', 'Space', 'Alt'])(
  'keeps a card opened with %s visible after unpin and unrelated movement until blur',
  (key) => {
    const row = renderLedgerCard('name')
    if (key === 'Tab') focusWithNavigationKey(row)
    else {
      act(() => row.focus())
      if (key === 'Alt') tapPinKey(row)
      else fireEvent.keyDown(row, { key: key === 'Space' ? ' ' : key })
    }
    act(() => vi.advanceTimersByTime(260))
    const card = screen.getByRole('dialog')
    if (key !== 'Alt') tapPinKey(row)
    expect(card).toHaveFocus()
    tapPinKey(card)
    expect(row).toHaveFocus()
    fireEvent.mouseMove(document.body)
    fireEvent.mouseLeave(document.documentElement)
    expect(card).toBeInTheDocument()
    expect(card).toHaveTextContent('Alt to pin')
    act(() => row.blur())
    expect(card).not.toBeInTheDocument()
  },
)

it('keeps a keyboard-opened card while focus moves inside it and closes on exit', async () => {
  render(
    <HoverCardProvider>
      <CardHarness />
      <button>Outside</button>
    </HoverCardProvider>,
  )
  const anchor = screen.getByText('Item anchor')
  anchor.focus()
  tapPinKey(anchor)
  const card = await screen.findByRole('dialog')
  tapPinKey(card)
  expect(anchor).toHaveFocus()
  const action = within(card).getByText('Card action')
  await userEvent.click(action)
  expect(action).toHaveFocus()
  const next = within(card).getByText('Hint anchor')
  act(() => next.focus())
  expect(next).toHaveFocus()
  act(() => screen.getByText('Outside').focus())
  expect(card).not.toBeInTheDocument()
})

it('keeps focus inside a released keyboard card across a child portal until it leaves both', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
      <button>Outside</button>
    </HoverCardProvider>,
  )
  const anchor = screen.getByText('Item anchor')
  anchor.focus()
  tapPinKey(anchor)
  act(() => vi.runOnlyPendingTimers())
  const parent = screen.getByRole('dialog')
  tapPinKey(parent)
  expect(anchor).toHaveFocus()
  const nested = screen.getByText('Nested anchor')
  focusWithNavigationKey(nested)
  expect(nested).toHaveFocus()
  tapPinKey(nested)
  act(() => vi.runOnlyPendingTimers())
  expect(parent).toBeInTheDocument()
  expect(screen.getByText('Nested facts').closest('[role=dialog]')).toHaveFocus()
  act(() => screen.getByText('Outside').focus())
  expect(screen.queryAllByRole('dialog')).toHaveLength(0)
})

it('keeps a pending neighbor when movement closes a released card', () => {
  const { name, other } = renderNamesInRow()
  fireEvent.mouseEnter(name)
  act(() => vi.runOnlyPendingTimers())
  const card = screen.getByRole('dialog')
  tapPinKey(document)
  fireEvent.mouseLeave(name)
  tapPinKey(card)
  expect(card).toHaveTextContent('Alt to pin')
  fireEvent.mouseEnter(other)
  fireEvent.mouseMove(other)
  expect(card).not.toBeInTheDocument()
  act(() => vi.runOnlyPendingTimers())
  expect(screen.getByRole('dialog')).toHaveTextContent('Other details')
})

it.each(['visible', 'pending'])(
  'removes a %s hint with its released parent on pointer exit',
  (stage) => {
    const anchor = renderOpenItemCard()
    tapPinKey(document)
    const parent = screen.getByRole('dialog')
    fireEvent.mouseLeave(anchor)
    tapPinKey(parent)
    expect(parent).toHaveTextContent('Alt to pin')
    fireEvent.mouseOver(screen.getByText('Hint anchor'))
    if (stage === 'visible') {
      act(() => vi.runOnlyPendingTimers())
      expect(screen.getByRole('tooltip')).toHaveTextContent('Nested hint')
    }
    fireEvent.mouseMove(document.body)
    act(() => vi.runOnlyPendingTimers())
    expect(parent).not.toBeInTheDocument()
    expect(screen.queryByRole('tooltip')).toBeNull()
  },
)

it.each([true, false])(
  'closes a pinned child with its released parent when the anchor started focused: %s',
  (isAnchorFocused) => {
    const anchor = renderOpenItemCard(isAnchorFocused)
    tapPinKey(document)
    const parent = screen.getByRole('dialog')
    fireEvent.mouseLeave(anchor)
    tapPinKey(parent)
    expect(parent).toHaveTextContent('Alt to pin')
    fireEvent.mouseEnter(screen.getByText('Nested anchor'))
    tapPinKey(anchor)
    expect(parent).toBeInTheDocument()
    const child = screen.getByText('Nested facts')
    expect(child.closest('[role=dialog]')).toHaveFocus()
    fireEvent.mouseMove(child)
    expect(parent).toBeInTheDocument()
    expect(child.closest('[role=dialog]')).toHaveFocus()
    fireEvent.mouseMove(document.body)
    expect(screen.queryAllByRole('dialog')).toHaveLength(0)
  },
)

it.each(['focused', 'pending', 'visible'])(
  'pins a %s nested anchor before unpinning only its card',
  (stage) => {
    renderOpenItemCard()
    tapPinKey(document)
    const parent = screen.getByRole('dialog')
    const anchor = screen.getByText('Nested anchor')
    if (stage === 'focused') act(() => anchor.focus())
    else fireEvent.mouseEnter(anchor)
    if (stage === 'visible') act(() => vi.advanceTimersByTime(120))
    tapPinKey(document.activeElement!)
    act(() => vi.advanceTimersByTime(120))
    expect(parent).toHaveClass('hover-card--pinned')
    const nested = screen.getAllByRole('dialog')[1]
    expect(nested).toHaveFocus()
    tapPinKey(nested)
    expect(parent).toHaveClass('hover-card--pinned')
    expect(nested).not.toHaveClass('hover-card--pinned')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(nested).not.toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBe(parent)
    expect(parent).toHaveClass('hover-card--pinned')
  },
)

it.each(['before', 'after'])(
  'closes the pinned card on the first Escape %s a refused pin timer runs',
  (when) => {
    const row = renderLedgerCard('row')
    fireEvent.mouseEnter(row)
    act(() => vi.advanceTimersByTime(260))
    tapPinKey(document)
    const card = screen.getByRole('dialog')
    expect(card).toHaveFocus()
    act(() => row.focus())
    tapPinKey(row)
    if (when === 'after') act(() => vi.runOnlyPendingTimers())
    expect(screen.getByRole('dialog')).toBe(card)
    expect(card).toHaveClass('hover-card--pinned')
    fireEvent.keyDown(row, { key: 'Escape' })
    act(() => vi.runOnlyPendingTimers())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(row).toHaveFocus()
  },
)

it('keeps the parent when Escape immediately follows pinning a pending child', () => {
  renderOpenItemCard()
  tapPinKey(document)
  const parent = screen.getByRole('dialog')
  fireEvent.mouseEnter(screen.getByText('Nested anchor'))
  act(() => {
    tapPinKey(parent)
    fireEvent.keyDown(parent, { key: 'Escape' })
  })
  act(() => vi.runOnlyPendingTimers())
  expect(screen.getByRole('dialog')).toBe(parent)
  expect(parent).toHaveClass('hover-card--pinned')
})

it('closes only the released child when Escape immediately follows unpin', () => {
  renderOpenItemCard()
  tapPinKey(document)
  const parent = screen.getByRole('dialog')
  fireEvent.mouseEnter(screen.getByText('Nested anchor'))
  act(() => vi.advanceTimersByTime(120))
  tapPinKey(document)
  const child = screen.getAllByRole('dialog')[1]
  act(() => {
    tapPinKey(child)
    fireEvent.keyDown(child, { key: 'Escape' })
  })
  expect(child).not.toBeInTheDocument()
  expect(screen.getByRole('dialog')).toBe(parent)
  expect(parent).toHaveClass('hover-card--pinned')
})

it('traps the top pinned card and returns the trap to its parent after Escape', async () => {
  render(
    <HoverCardProvider>
      <CardHarness />
      <button>Outside action</button>
    </HoverCardProvider>,
  )
  const outerAnchor = screen.getByRole('button', { name: 'Item anchor' })
  outerAnchor.focus()
  tapPinKey(outerAnchor)
  await waitFor(() => expect(screen.getAllByRole('dialog')[0]).toHaveClass('hover-card--pinned'))
  const outerCard = screen.getByRole('dialog')
  await userEvent.tab()
  const nestedAnchor = screen.getByRole('button', { name: 'Nested anchor' })
  expect(nestedAnchor).toHaveFocus()
  await screen.findByText('Nested facts')
  await userEvent.keyboard('{Alt}')
  const [parentCard, nestedCard] = screen.getAllByRole('dialog')
  expect(parentCard).toBe(outerCard)
  expect(nestedCard).toHaveClass('hover-card--pinned')
  expect(nestedCard).toHaveFocus()

  await userEvent.tab()
  const deepAnchor = screen.getByRole('button', { name: 'Enchantment anchor' })
  expect(deepAnchor).toHaveFocus()
  await userEvent.tab()
  expect(deepAnchor).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  expect(nestedCard).not.toBeInTheDocument()
  expect(nestedAnchor).toHaveFocus()
  await userEvent.tab({ shift: true })
  expect(screen.getByRole('button', { name: 'Card action' })).toHaveFocus()
  await userEvent.tab()
  expect(nestedAnchor).toHaveFocus()
})

it.each(['focus', 'pointer'] as const)(
  'pops a %s-opened card when Escape immediately follows Alt',
  (openedBy) => {
    vi.useFakeTimers()
    render(
      <HoverCardProvider>
        <LedgerTable
          columns={[
            {
              key: 'name',
              label: 'Name',
              minWidth: 120,
              sortValue: (row) => row.name,
              render: (row) => row.name,
            },
          ]}
          rowCount={1}
          rowAt={() => ({ id: 1, name: 'Belt' })}
          rowKey={(row) => row.id}
          onRowActivate={vi.fn()}
          hoverCard={(row) =>
            createHoverCard({ kind: 'item', delayMs: 260, render: () => row.name })
          }
          isVirtualized={false}
        />
      </HoverCardProvider>,
    )
    const anchor = screen.getByRole('row', { name: 'Belt' })
    if (openedBy === 'focus') focusWithNavigationKey(anchor)
    else fireEvent.mouseEnter(anchor)
    act(() => vi.advanceTimersByTime(260))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    act(() => {
      const keyTarget = openedBy === 'focus' ? anchor : document
      keyTarget.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt', bubbles: true }))
      keyTarget.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt', bubbles: true }))
      keyTarget.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(anchor).toHaveFocus()
    act(() => vi.runOnlyPendingTimers())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(anchor).toHaveFocus()
  },
)

it('delays opening, pins the top card, stacks nested cards, and pops with Escape', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByText('Item anchor'), { clientX: 32 })
  act(() => vi.advanceTimersByTime(259))
  expect(screen.queryByText('Nested anchor')).toBeNull()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.getByText('Nested anchor')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Item anchor' })).not.toHaveAttribute(
    'data-hover-card-pinned',
  )
  tapPinKey(document)
  expect(screen.getAllByRole('dialog')[0]).toHaveClass('hover-card--pinned')
  expect(screen.getByRole('button', { name: 'Item anchor' })).toHaveAttribute(
    'data-hover-card-pinned',
  )
  act(() => screen.getByRole('button', { name: 'Item anchor' }).focus())
  const cardAction = screen.getByRole('button', { name: 'Card action' })
  act(() => cardAction.focus())
  fireEvent.mouseDown(cardAction)
  fireEvent.click(cardAction)
  expect(screen.getAllByRole('dialog')[0]).toHaveClass('hover-card--pinned')
  fireEvent.mouseLeave(screen.getByText('Item anchor'))
  expect(screen.getByRole('button', { name: 'Item anchor' })).toHaveAttribute(
    'data-hover-card-pinned',
  )
  fireEvent.mouseEnter(screen.getByText('Nested anchor'))
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getByText('Nested facts')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Nested anchor' })).not.toHaveAttribute(
    'data-hover-card-pinned',
  )
  tapPinKey(document)
  expect(screen.getByRole('button', { name: 'Nested anchor' })).toHaveAttribute(
    'data-hover-card-pinned',
  )
  expect(screen.getByRole('button', { name: 'Item anchor' })).toHaveAttribute(
    'data-hover-card-pinned',
  )
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByText('Nested facts')).toBeNull()
  expect(screen.getByRole('button', { name: 'Nested anchor' })).not.toHaveAttribute(
    'data-hover-card-pinned',
  )
  expect(screen.getByText('Nested anchor')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Item anchor' })).toHaveAttribute(
    'data-hover-card-pinned',
  )
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByText('Nested anchor')).toBeNull()
  expect(screen.getByRole('button', { name: 'Item anchor' })).not.toHaveAttribute(
    'data-hover-card-pinned',
  )
})

it('closes only deeper cards on mousedown inside a card and keeps the row click working', () => {
  const itemAnchor = renderOpenItemCard()
  tapPinKey(document)
  fireEvent.mouseLeave(itemAnchor)
  const nestedAnchor = screen.getByRole('button', { name: 'Nested anchor' })
  fireEvent.mouseEnter(nestedAnchor)
  act(() => vi.advanceTimersByTime(120))
  const enchantmentAnchor = screen.getByRole('button', { name: 'Enchantment anchor' })
  fireEvent.mouseEnter(enchantmentAnchor)
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getAllByRole('dialog').map((card) => card.dataset.depth)).toEqual(['0', '1', '2'])
  tapPinKey(document)
  expect(enchantmentAnchor).toHaveAttribute('data-hover-card-pinned')

  fireEvent.mouseDown(screen.getByText('Nested facts'))
  expect(screen.getAllByRole('dialog').map((card) => card.dataset.depth)).toEqual(['0', '1'])
  expect(enchantmentAnchor).not.toHaveAttribute('data-hover-card-pinned')
  expect(itemAnchor).toHaveAttribute('data-hover-card-pinned')
  expect(screen.getByText('Nested facts')).toBeInTheDocument()

  fireEvent.mouseEnter(enchantmentAnchor)
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getAllByRole('dialog')).toHaveLength(3)
  fireEvent.mouseDown(nestedAnchor)
  fireEvent.click(nestedAnchor)
  expect(nestedAnchor).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getAllByRole('dialog').map((card) => card.dataset.depth)).toEqual(['0'])
  expect(itemAnchor).toHaveAttribute('data-hover-card-pinned')
  expect(screen.getAllByRole('dialog')[0]).toHaveClass('hover-card--pinned')
})

it('closes a deeper card when its pinned parent is the first remaining card', () => {
  const itemAnchor = renderOpenItemCard()
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Nested anchor' }))
  act(() => vi.advanceTimersByTime(120))
  tapPinKey(document)
  fireEvent.mouseLeave(itemAnchor)
  expect(screen.getAllByRole('dialog').map((card) => card.dataset.depth)).toEqual(['1'])

  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Enchantment anchor' }))
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getAllByRole('dialog').map((card) => card.dataset.depth)).toEqual(['1', '2'])
  fireEvent.mouseDown(screen.getByText('Nested facts'))
  expect(screen.getAllByRole('dialog').map((card) => card.dataset.depth)).toEqual(['1'])
  expect(screen.getByRole('dialog')).toHaveClass('hover-card--pinned')
})

it('cancels a pending nested card on mousedown inside its parent', () => {
  const itemAnchor = renderOpenItemCard()
  tapPinKey(document)
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Nested anchor' }))
  act(() => vi.advanceTimersByTime(119))

  fireEvent.mouseDown(screen.getByRole('button', { name: 'Card action' }))
  act(() => vi.advanceTimersByTime(1))
  expect(screen.getAllByRole('dialog').map((card) => card.dataset.depth)).toEqual(['0'])
  expect(itemAnchor).toHaveAttribute('data-hover-card-pinned')
})

it('keeps an unpinned card through clicks on its anchor and elsewhere until mouse leave', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
      <button>Filter chip</button>
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Item anchor' })
  fireEvent.mouseEnter(anchor)
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(anchor).not.toHaveAttribute('data-hover-card-pinned')

  fireEvent.mouseDown(anchor)
  fireEvent.click(anchor)
  expect(anchor).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(anchor).not.toHaveAttribute('data-hover-card-pinned')

  fireEvent.mouseDown(screen.getByRole('dialog'))
  fireEvent.click(screen.getByRole('dialog'))
  expect(anchor).not.toHaveAttribute('data-hover-card-pinned')

  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Nested anchor' }))
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getAllByRole('dialog')).toHaveLength(2)
  fireEvent.mouseDown(screen.getByRole('button', { name: 'Card action' }))
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  expect(anchor).not.toHaveAttribute('data-hover-card-pinned')

  fireEvent.mouseDown(screen.getByRole('button', { name: 'Filter chip' }))
  fireEvent.click(screen.getByRole('button', { name: 'Filter chip' }))
  expect(screen.getByRole('dialog')).toBeInTheDocument()

  fireEvent.mouseDown(document.body)
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  fireEvent.mouseLeave(anchor)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(anchor).not.toHaveAttribute('data-hover-card-pinned')
})

it('keeps a pointer-opened card when its anchor blurs after a click', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
      <button>Detail control</button>
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Item anchor' })
  fireEvent.mouseEnter(anchor, { clientX: 48 })
  act(() => vi.advanceTimersByTime(260))
  const card = screen.getByRole('dialog')
  const pointerLeft = card.style.left

  fireEvent.pointerDown(anchor)
  act(() => anchor.focus())
  fireEvent.click(anchor)
  act(() => screen.getByRole('button', { name: 'Detail control' }).focus())

  expect(anchor).not.toHaveFocus()
  expect(card).toBeInTheDocument()
  expect(card.style.left).toBe(pointerLeft)
  fireEvent.mouseLeave(anchor)
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('closes a focus-opened card when its anchor blurs', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
      <button>Next control</button>
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Item anchor' })
  const nextControl = screen.getByRole('button', { name: 'Next control' })
  focusWithNavigationKey(anchor)
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()

  act(() => nextControl.focus())
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(nextControl).toHaveFocus()

  focusWithNavigationKey(anchor)
  act(() => nextControl.focus())
  act(() => vi.advanceTimersByTime(260))
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('clears a pinned card and its nested card on outside mousedown', () => {
  const anchor = renderOpenItemCard()
  tapPinKey(document)
  expect(anchor).toHaveAttribute('data-hover-card-pinned')
  expect(screen.getByRole('dialog')).toHaveFocus()
  fireEvent.mouseLeave(anchor)
  fireEvent.mouseEnter(screen.getByText('Nested anchor'))
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getAllByRole('dialog')).toHaveLength(2)
  expect(screen.getByRole('button', { name: 'Nested anchor' })).not.toHaveAttribute(
    'data-hover-card-pinned',
  )

  fireEvent.mouseDown(document.body)
  expect(screen.queryAllByRole('dialog')).toHaveLength(0)
  expect(anchor).not.toHaveAttribute('data-hover-card-pinned')
  expect(anchor).toHaveFocus()
  act(() => vi.runOnlyPendingTimers())
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('clears a hint anchored inside a pinned card on parent and outside mousedown', () => {
  const anchor = renderOpenItemCard()
  tapPinKey(document)
  fireEvent.mouseLeave(anchor)
  fireEvent.mouseOver(screen.getByRole('button', { name: 'Hint anchor' }))
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('tooltip')).toHaveTextContent('Nested hint')

  fireEvent.mouseDown(screen.getByRole('button', { name: 'Card action' }))
  expect(screen.queryByRole('tooltip')).toBeNull()
  expect(screen.getByRole('dialog')).toHaveClass('hover-card--pinned')
  fireEvent.mouseOver(screen.getByRole('button', { name: 'Hint anchor' }))
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('tooltip')).toHaveTextContent('Nested hint')

  fireEvent.mouseDown(document.body)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByRole('tooltip')).toBeNull()
})

it.each(['pending', 'shown'])('drops a %s hint when its anchor leaves the page', async (state) => {
  vi.useFakeTimers()
  const { rerender } = render(
    <HoverCardProvider>
      <span data-tip="Helpful text">Help</span>
    </HoverCardProvider>,
  )
  fireEvent.mouseOver(screen.getByText('Help'))
  if (state === 'shown') {
    act(() => vi.advanceTimersByTime(260))
    expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful text')
  }
  rerender(<HoverCardProvider>{null}</HoverCardProvider>)
  const opened: Element[] = []
  const observer = new MutationObserver((changes) => {
    for (const change of changes)
      for (const node of change.addedNodes)
        if (node instanceof Element && node.matches('[role="tooltip"]')) opened.push(node)
  })
  observer.observe(document.body, { childList: true })
  await act(() => vi.advanceTimersByTimeAsync(260))
  observer.disconnect()
  expect(opened).toHaveLength(0)
  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('keeps a data-tip hint through mousedown until mouseout', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <button data-tip="Helpful text">Help</button>
    </HoverCardProvider>,
  )
  fireEvent.mouseOver(screen.getByText('Help'))
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful text')
  expect(screen.getByRole('tooltip')).toHaveClass('hover-card--hint')
  fireEvent.mouseDown(screen.getByText('Help'))
  fireEvent.click(screen.getByText('Help'))
  expect(screen.getByRole('tooltip')).toBeInTheDocument()
  fireEvent.mouseDown(document.body)
  fireEvent.click(document.body)
  expect(screen.getByRole('tooltip')).toBeInTheDocument()
  fireEvent.mouseOut(screen.getByText('Help'))
  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('owns document hints once when a card surface has its own provider', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <button data-tip="Outer hint">Outer anchor</button>
      <HoverCardProvider>
        <button data-tip="Inner hint">Inner anchor</button>
      </HoverCardProvider>
    </HoverCardProvider>,
  )
  for (const name of ['Outer', 'Inner']) {
    const anchor = screen.getByRole('button', { name: `${name} anchor` })
    fireEvent.mouseOver(anchor)
    act(() => vi.advanceTimersByTime(300))
    expect(screen.getAllByRole('tooltip')).toHaveLength(1)
    expect(screen.getByRole('tooltip')).toHaveTextContent(`${name} hint`)
    fireEvent.mouseOut(anchor)
    expect(screen.queryByRole('tooltip')).toBeNull()
  }
})

it('opens a data-tip hint from focus and dismisses it on Escape without moving focus', () => {
  vi.useFakeTimers()
  const onEscape = vi.fn()
  render(
    <HoverCardProvider>
      <HintAnchor text="Helpful text">
        <button onKeyDown={onEscape}>Help</button>
      </HintAnchor>
      <button>Next control</button>
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Help' })
  act(() => anchor.focus())
  act(() => vi.advanceTimersByTime(260))
  expect(screen.queryByRole('tooltip')).toBeNull()
  act(() => anchor.blur())
  focusWithNavigationKey(anchor)
  act(() => vi.advanceTimersByTime(259))
  expect(screen.queryByRole('tooltip')).toBeNull()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful text')

  fireEvent.keyDown(anchor, { key: 'Escape' })
  expect(screen.queryByRole('tooltip')).toBeNull()
  expect(anchor).toHaveFocus()
  expect(onEscape).toHaveBeenCalled()
  fireEvent.mouseOver(anchor)
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful text')
  expectReopenOnMouseReturn(anchor, 'tooltip', 260)

  act(() => screen.getByRole('button', { name: 'Next control' }).focus())
  expect(screen.queryByRole('tooltip')).toBeNull()
  focusWithNavigationKey(anchor)
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful text')
  act(() => screen.getByRole('button', { name: 'Next control' }).focus())
  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('cancels pending and open hints on mouse exit after Escape while focus stays put', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <button data-tip="Helpful text">Help</button>
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Help' })
  focusWithNavigationKey(anchor)
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful text')
  moveMouse(document.body, anchor)
  moveMouse(anchor, document.body)
  expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful text')

  fireEvent.keyDown(anchor, { key: 'Escape' })
  expect(screen.queryByRole('tooltip')).toBeNull()
  expect(anchor).toHaveFocus()
  fireEvent.mouseOver(anchor)
  act(() => vi.advanceTimersByTime(30))
  expect(screen.queryByRole('tooltip')).toBeNull()
  moveMouse(anchor, document.body)
  expect(screen.queryByRole('tooltip')).toBeNull()

  expect(anchor).toHaveFocus()
  moveMouse(document.body, anchor)
  expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful text')
  moveMouse(anchor, document.body)
  expect(screen.queryByRole('tooltip')).toBeNull()
  expect(anchor).toHaveFocus()
  moveMouse(document.body, anchor)
  expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful text')
})

it('opens a pinned card from a focused anchor on Alt', () => {
  vi.useFakeTimers()
  const focusElement = HTMLElement.prototype.focus
  vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
    this: HTMLElement,
    options?: FocusOptions,
  ) {
    if (this.matches('[data-hover-card]') && this.style.visibility === 'hidden') return
    focusElement.call(this, options)
  })
  render(
    <StrictMode>
      <HoverCardProvider>
        <CardHarness />
      </HoverCardProvider>
    </StrictMode>,
  )
  const anchor = screen.getByText('Item anchor')
  anchor.focus()
  tapPinKey(anchor)
  act(() => vi.advanceTimersByTime(0))
  expect(screen.getAllByRole('dialog')[0]).toHaveClass('hover-card--pinned')
  expect(anchor).toHaveAttribute('data-hover-card-pinned')
  expect(screen.getByRole('dialog')).toHaveFocus()
  fireEvent.mouseLeave(anchor)
  expect(screen.getByText('Nested anchor')).toBeInTheDocument()
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(anchor).toHaveFocus()
  expect(screen.queryByRole('dialog')).toBeNull()
})

function stubFixedBox(bounds: DOMRect): void {
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue(
    Object.assign([bounds], { item: (index: number) => (index === 0 ? bounds : null) }),
  )
}

function fixedRect(rect: DOMRectInit): FixedRect {
  return new FixedBox(null).rect(DOMRect.fromRect(rect))
}

it('places pointer rows beside the pointer and inline anchors at their left edge', () => {
  const anchorRect = fixedRect({ x: 120, y: 100, width: 200, height: 24 })
  const measurements = {
    anchorRect,
    cardWidth: 300,
    cardHeight: 150,
    viewportWidth: 1024,
    viewportHeight: 768,
  }
  expect(positionedCard({ ...measurements, pointerX: 240, isRow: true }).left).toBe(254)
  expect(positionedCard({ ...measurements, pointerX: 240, isRow: false }).left).toBe(120)
  expect(positionedCard({ ...measurements, pointerX: 310, isRow: false }).left).toBe(120)
  expect(positionedCard({ ...measurements, pointerX: null }).top).toBe(anchorRect.bottom + 6)
})

it.each([
  ['B', 402, 714, 0, -24, 240.9, 139, 171, 8],
  ['F', 241, 428, -83, -161, 157.9, -38, -6, -75],
] as const)(
  'opens a full-width card beside the anchor in Safari state %s',
  (_, width, height, x, y, left, top, expectedTop, expectedLeft) => {
    vi.useFakeTimers()
    vi.stubGlobal('innerWidth', width)
    vi.stubGlobal('innerHeight', height)
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(402)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(714)
    const bounds = new DOMRect(x, y, 402, 714)
    stubFixedBox(bounds)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.matches('.hover-card, .hover-card__content')
        ? new DOMRect(0, 0, 386, 150)
        : new DOMRect(left, top, 114.1, 26)
    })
    render(
      <HoverCardProvider>
        <CardHarness />
      </HoverCardProvider>,
    )
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Item anchor' }))
    act(() => vi.advanceTimersByTime(260))
    const { style } = screen.getByRole('dialog')
    expect({
      top: y + parseFloat(style.top),
      left: x + parseFloat(style.left),
      width: style.width,
    }).toEqual({ top: expectedTop, left: expectedLeft, width: '386px' })
  },
)

it('pins a delayed card using the fixed origin at the time of the request', () => {
  vi.useFakeTimers()
  const bounds = new DOMRect(-83, -161, 402, 714)
  stubFixedBox(bounds)
  vi.stubGlobal('innerWidth', 402)
  vi.stubGlobal('innerHeight', 714)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.matches('.hover-card, .hover-card__content')
      ? new DOMRect(0, 0, 386, 50)
      : new DOMRect(157.9, -38, 114.1, 26)
  })
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="Slow" prefetch={() => new Promise(() => {})} />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button'))
  tapPinKey(document)
  expect(screen.queryByRole('dialog')).toBeNull()
  bounds.x = 0
  bounds.y = 0
  act(() => vi.advanceTimersByTime(600))
  expect(screen.getByRole('dialog')).toHaveStyle({ top: '155px', left: '8px', maxHeight: '551px' })
})

it('defaults pointer-opened cards and hints to the anchor edge', () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.matches('.hover-card, .hover-card__content')) return new DOMRect(0, 0, 300, 150)
    return new DOMRect(120, 100, 200, 24)
  })
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
      <button data-tip="Helpful text">Hint anchor</button>
    </HoverCardProvider>,
  )
  const cardAnchor = screen.getByRole('button', { name: 'Item anchor' })
  fireEvent.mouseEnter(cardAnchor, { clientX: 310 })
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog').style.left).toBe('120px')
  fireEvent.mouseLeave(cardAnchor)
  fireEvent.mouseOver(screen.getByRole('button', { name: 'Hint anchor' }), { clientX: 310 })
  act(() => vi.advanceTimersByTime(0))
  expect(screen.queryByRole('tooltip')).toBeNull()
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('tooltip').style.left).toBe('120px')
})

it('places cards above crowded anchors and caps a too-tall card without covering its anchor', () => {
  const bottomAnchor = fixedRect({ x: 355, y: 280, width: 20, height: 24 })
  const bottomMeasurements = {
    anchorRect: bottomAnchor,
    cardWidth: 300,
    viewportWidth: 375,
    viewportHeight: 320,
  }
  const cardThatFitsAbove = positionedCard({
    ...bottomMeasurements,
    pointerX: 355,
    cardHeight: 150,
    isRow: true,
  })
  expect(cardThatFitsAbove).toMatchObject({
    left: 67,
    top: 124,
  })
  expect(cardThatFitsAbove).not.toHaveProperty('maxHeight')
  const tallCard = positionedCard({
    ...bottomMeasurements,
    pointerX: null,
    cardHeight: 300,
  })
  expect(tallCard).toMatchObject({ left: 67, top: 50, maxHeight: 224 })
  expect(tallCard.top + (tallCard.maxHeight ?? 0)).toBeLessThanOrEqual(bottomAnchor.top - 6)

  const middleAnchor = fixedRect({ x: 100, y: 323, width: 200, height: 32 })
  const middleCard = positionedCard({
    anchorRect: middleAnchor,
    pointerX: null,
    cardWidth: 300,
    cardHeight: 534,
    viewportWidth: 1440,
    viewportHeight: 900,
  })
  expect(middleCard).toMatchObject({ left: 100, top: 361, maxHeight: 531 })
  expect(middleCard.top).toBeGreaterThanOrEqual(middleAnchor.bottom + 6)
})

it.each([150, 400])('keeps a capped card clear of the anchor ring at y=%i', (y) => {
  const anchorRect = fixedRect({ x: 100, y, width: 100, height: 24 })
  const measurements = {
    anchorRect,
    pointerX: null,
    cardWidth: 300,
    viewportWidth: 1440,
    viewportHeight: 600,
    focusRingClearance: 9,
  }
  const capped = positionedCard({ ...measurements, cardHeight: 700 })
  const isBelow = y === 150
  expect(capped.maxHeight).toBe(isBelow ? 600 - 8 - anchorRect.bottom - 9 : anchorRect.top - 9 - 8)
  expect(
    isBelow ? capped.top - anchorRect.bottom : anchorRect.top - capped.top - capped.maxHeight!,
  ).toBe(9)
  const uncapped = positionedCard({ ...measurements, cardHeight: 50 })
  expect(uncapped.maxHeight).toBeUndefined()
  expect(uncapped.top - anchorRect.bottom).toBe(6)
  const beside = positionedCard({
    ...measurements,
    cardHeight: 700,
    isRow: true,
    besideRect: anchorRect,
  })
  expect(beside.top).toBe(capped.top)
  expect(beside.maxHeight).toBe(capped.maxHeight)
})

it('places a short loading card on the side with more room', () => {
  const rowRect = fixedRect({ x: 400, y: 650, width: 280, height: 32 })
  const position = positionedCard({
    anchorRect: rowRect,
    pointerX: 440,
    cardWidth: 300,
    cardHeight: 80,
    viewportWidth: 1440,
    viewportHeight: 900,
    isRow: true,
    shouldPreferRoomierSide: true,
  })
  expect(position.top + 80).toBeLessThanOrEqual(rowRect.top - 6)
  expect(position).not.toHaveProperty('maxHeight')
})

it('keeps a pointer row card in place when clicking focuses its row', () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.matches('.ledger-row')) return new DOMRect(400, 200, 268, 32)
    if (this.matches('.hover-card, .hover-card__content')) return new DOMRect(0, 0, 300, 180)
    return new DOMRect(0, 0, 100, 28)
  })
  vi.useFakeTimers()
  const onRowActivate = vi.fn()
  render(
    <HoverCardProvider>
      <LedgerTable
        columns={[
          {
            key: 'name',
            label: 'Name',
            minWidth: 120,
            sortValue: (row) => row.name,
            render: (row) => row.name,
          },
        ]}
        rowCount={1}
        rowAt={() => ({ id: 1, name: 'Belt' })}
        rowKey={(row) => row.id}
        onRowActivate={onRowActivate}
        hoverCard={(row) => createHoverCard({ kind: 'item', delayMs: 0, render: () => row.name })}
        isVirtualized={false}
      />
    </HoverCardProvider>,
  )
  const row = screen.getByRole('row', { name: 'Belt' })
  fireEvent.mouseEnter(row, { clientX: 475 })
  act(() => vi.runOnlyPendingTimers())
  expect(screen.getByRole('dialog').style.left).toBe('489px')

  fireEvent.pointerDown(row)
  act(() => row.focus())
  fireEvent.pointerUp(row)
  fireEvent.click(row)
  act(() => vi.runOnlyPendingTimers())

  expect(onRowActivate).toHaveBeenCalledOnce()
  expect(screen.getByRole('dialog').style.left).toBe('489px')

  fireEvent.pointerDown(row)
  fireEvent.mouseLeave(row)
  fireEvent.pointerUp(document.body)
  act(() => row.blur())
  focusWithNavigationKey(row, 'ArrowDown')
  act(() => vi.runOnlyPendingTimers())
  expect(screen.getByRole('dialog').style.left).toBe('676px')
})

it('follows a pointer row after content shifts it and freezes after pinning', async () => {
  vi.useFakeTimers()
  const frames = stubAnimationFrames()
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.matches('.hover-card, .hover-card__content')) return new DOMRect(0, 0, 300, 180)
    if (this.textContent === 'Moving row') {
      const isShifted = screen.queryByTestId('inserted-content') !== null
      return new DOMRect(isShifted ? 420 : 400, isShifted ? 240 : 200, 268, 32)
    }
    return new DOMRect(0, 0, 100, 28)
  })
  function MovingRow(): React.JSX.Element {
    const [isShifted, setIsShifted] = useState(false)
    const hover = useHoverCard(
      createHoverCard({ kind: 'item', delayMs: 0, render: () => 'Row card' }),
      { isRow: true },
    )
    return (
      <>
        <button onClick={() => setIsShifted((isCurrentShifted) => !isCurrentShifted)}>
          Move row
        </button>
        {isShifted && <div data-testid="inserted-content">New content above</div>}
        <button {...hover.actingProps}>Moving row</button>
      </>
    )
  }
  render(
    <HoverCardProvider>
      <MovingRow />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Moving row' }), { clientX: 475 })
  act(() => vi.advanceTimersByTime(0))
  const card = screen.getByRole('dialog')
  expect(card.style.left).toBe('489px')
  expect(card.style.top).toBe('238px')

  fireEvent.click(screen.getByRole('button', { name: 'Move row' }))
  await act(async () => {})
  fireEvent.scroll(window)
  fireEvent.scroll(window)
  expect(frames).toHaveLength(1)
  const unpinnedFrame = frames.shift()
  if (!unpinnedFrame) throw new Error('Unpinned card did not watch its anchor')
  act(() => unpinnedFrame(0))
  expect(card.style.left).toBe('509px')
  expect(card.style.top).toBe('278px')

  tapPinKey(document)
  expect(card).toHaveClass('hover-card--pinned')
  fireEvent.click(screen.getByRole('button', { name: 'Move row' }))
  const pinnedFrame = frames.shift()
  if (pinnedFrame) act(() => pinnedFrame(16))
  expect(card.style.left).toBe('509px')
  expect(card.style.top).toBe('278px')
  tapPinKey(card)
  expect(card).not.toHaveClass('hover-card--pinned')
  expect(card.style.left).toBe('509px')
  expect(card.style.top).toBe('278px')
})

it('restores the anchor gap after visual viewport resize and scroll until pinned', () => {
  vi.useFakeTimers()
  const frames = stubAnimationFrames()
  const viewport = new EventTarget()
  vi.stubGlobal('visualViewport', viewport)
  const bounds = new DOMRect(0, 0, 1024, 768)
  stubFixedBox(bounds)
  render(
    <HoverCardProvider>
      <CardHarness />
    </HoverCardProvider>,
  )
  const anchor = screen.getByRole('button', { name: 'Item anchor' })
  const rect = new DOMRect(100, 200, 160, 32)
  vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(rect)
  fireEvent.mouseEnter(anchor)
  act(() => vi.advanceTimersByTime(260))
  const card = screen.getByRole('dialog')
  function moveOrigin(event: 'resize' | 'scroll', x: number, y: number): void {
    bounds.x = x
    bounds.y = y
    viewport.dispatchEvent(new Event(event))
    act(() => frames.splice(0).forEach((frame) => frame(0)))
  }
  function expectAttached(): void {
    expect(bounds.top + parseFloat(card.style.top) - rect.bottom).toBe(6)
    expect(bounds.left + parseFloat(card.style.left)).toBe(rect.left)
  }
  expectAttached()
  moveOrigin('resize', -15, -24)
  expectAttached()
  moveOrigin('scroll', -60, -103)
  expectAttached()
  tapPinKey(document)
  expect(card).toHaveClass('hover-card--pinned')
  const pinned = { left: card.style.left, top: card.style.top }
  moveOrigin('resize', -20, -40)
  expect(card).toHaveStyle(pinned)
  moveOrigin('scroll', 0, 0)
  expect(card).toHaveStyle(pinned)
})

it('does not keep measuring an idle unpinned card', () => {
  vi.useFakeTimers()
  const frames = stubAnimationFrames()
  const bounds = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      if (this.matches('.hover-card, .hover-card__content')) return new DOMRect(0, 0, 300, 180)
      return new DOMRect(100, 200, 160, 32)
    })
  render(
    <HoverCardProvider>
      <CardHarness />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Item anchor' }), { clientX: 150 })
  act(() => vi.advanceTimersByTime(260))
  const initialFrames = frames.splice(0)
  act(() => initialFrames.forEach((frame) => frame(0)))
  const measuredCount = bounds.mock.calls.length
  act(() => vi.advanceTimersByTime(1000))
  expect(frames).toHaveLength(0)
  expect(bounds).toHaveBeenCalledTimes(measuredCount)
})

it('caps a card released before its loading frame appears as the data arrives', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('innerHeight', 900)
  let finish!: () => void
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.matches('.hover-card, .hover-card__content')
      ? new DOMRect(0, 0, 300, 50)
      : new DOMRect(100, 600, 160, 26)
  })
  render(
    <HoverCardProvider>
      <PrefetchAnchor name="Slow" prefetch={() => pending} />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button'))
  tapPinKey(document)
  tapPinKey(document)
  expect(screen.queryByRole('dialog')).toBeNull()
  act(() => vi.advanceTimersByTime(600))
  const card = screen.getByRole('dialog')
  expect(card).toHaveClass('hover-card--released')
  const top = Number.parseFloat(card.style.top)
  await act(async () => finish())
  expect(card.style.top).toBe(`${top}px`)
  expect(card.style.maxHeight).toBe(`${window.innerHeight - 8 - top}px`)
})

it('keeps a directly pinned loading card inside the viewport as its content grows', () => {
  vi.useFakeTimers()
  vi.stubGlobal('innerWidth', 375)
  vi.stubGlobal('innerHeight', 900)
  let notifyResize = (): void => {}
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        notifyResize = (): void => callback([], this as ResizeObserver)
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.matches('.hover-card__content'))
      return new DOMRect(0, 0, 300, this.textContent?.includes('Loaded') ? 600 : 50)
    if (this.matches('.hover-card')) {
      const naturalHeight = this.textContent?.includes('Loaded') ? 600 : 50
      const inlineCap = Number.parseFloat(this.style.maxHeight)
      return new DOMRect(
        8,
        Number.parseFloat(this.style.top) || 0,
        359,
        Math.min(naturalHeight, inlineCap || Infinity),
      )
    }
    return new DOMRect(100, 600, 160, 26)
  })
  function LoadingCard(): React.JSX.Element {
    const [isLoaded, setIsLoaded] = useState(false)
    useEffect(() => {
      const timer = window.setTimeout(() => setIsLoaded(true), 100)
      return () => window.clearTimeout(timer)
    }, [])
    return <span>{isLoaded ? 'Loaded quest details' : 'Loading quest'}</span>
  }
  function QuestAnchor(): React.JSX.Element {
    const hover = useHoverCard(
      createHoverCard({ kind: 'quest', delayMs: 0, render: () => <LoadingCard /> }),
    )
    return <button {...hover.actingProps}>Quest link</button>
  }
  render(
    <HoverCardProvider>
      <QuestAnchor />
    </HoverCardProvider>,
  )
  tapPinKey(screen.getByRole('button', { name: 'Quest link' }))
  act(() => vi.advanceTimersByTime(0))
  const card = screen.getByRole('dialog')
  expect(card).toHaveClass('hover-card--pinned')
  const placedTop = card.style.top
  expect(placedTop).toBe('632px')

  act(() => vi.advanceTimersByTime(100))
  act(() => notifyResize())
  expect(card.style.top).toBe(placedTop)
  expect(card.getBoundingClientRect().bottom).toBeLessThanOrEqual(892)
})

it('re-reads the name cell when a keyboard row moves', async () => {
  vi.useFakeTimers()
  const frames = stubAnimationFrames()
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.matches('.hover-card, .hover-card__content')) return new DOMRect(0, 0, 300, 180)
    const isShifted = screen.queryByTestId('inserted-content') !== null
    if (this.matches('.ledger-cell--primary'))
      return new DOMRect(
        isShifted ? 470 : 450,
        isShifted ? 240 : 200,
        this.classList.contains('wide-name') ? 200 : 160,
        32,
      )
    if (this.textContent === 'Moving row')
      return new DOMRect(isShifted ? 420 : 400, isShifted ? 240 : 200, 268, 32)
    return new DOMRect(0, 0, 100, 28)
  })
  function MovingRow(): React.JSX.Element {
    const [isShifted, setIsShifted] = useState(false)
    const [isWider, setIsWider] = useState(false)
    const hover = useHoverCard(
      createHoverCard({ kind: 'item', delayMs: 0, render: () => 'Row card' }),
      {
        isRow: true,
        getBesideElement: (anchor) => anchor.querySelector<HTMLElement>('.ledger-cell--primary'),
      },
    )
    return (
      <>
        <button onClick={() => setIsShifted(true)}>Insert content above</button>
        <button onClick={() => setIsWider(true)}>Widen name cell</button>
        {isShifted && <div data-testid="inserted-content">New content above</div>}
        <button {...hover.actingProps}>
          <span className={`ledger-cell--primary${isWider ? ' wide-name' : ''}`}>Moving row</span>
        </button>
      </>
    )
  }
  render(
    <HoverCardProvider>
      <MovingRow />
    </HoverCardProvider>,
  )
  focusWithNavigationKey(screen.getByRole('button', { name: 'Moving row' }))
  act(() => vi.advanceTimersByTime(0))
  const card = screen.getByRole('dialog')
  expect(card.style.left).toBe('618px')
  expect(card.style.top).toBe('238px')

  fireEvent.click(screen.getByRole('button', { name: 'Insert content above' }))
  await act(async () => {})
  const frame = frames.shift()
  if (!frame) throw new Error('Unpinned card did not watch its anchor')
  act(() => frame(0))
  expect(card.style.left).toBe('638px')
  expect(card.style.top).toBe('278px')

  fireEvent.click(screen.getByRole('button', { name: 'Widen name cell' }))
  await act(async () => {})
  const widthFrame = frames.shift()
  if (!widthFrame) throw new Error('Unpinned card stopped watching its name cell')
  act(() => widthFrame(16))
  expect(card.style.left).toBe('678px')
  expect(card.style.top).toBe('278px')
})

it('moves an initially short card above when its loaded content no longer fits below', () => {
  let notifyResize = (): void => {}
  const observedElements: Element[] = []
  function AsyncCardContent(): React.JSX.Element {
    const [isLoaded, setIsLoaded] = useState(false)
    useEffect(() => {
      const timer = window.setTimeout(() => setIsLoaded(true), 100)
      return () => window.clearTimeout(timer)
    }, [])
    return <span>{isLoaded ? 'Loaded details' : 'Loading details'}</span>
  }
  function AsyncCardAnchor(): React.JSX.Element {
    const anchor = useHoverCard(
      createHoverCard({ kind: 'item', delayMs: 0, render: () => <AsyncCardContent /> }),
    )
    return <button {...anchor.actingProps}>Async anchor</button>
  }
  vi.stubGlobal('innerWidth', 1440)
  vi.stubGlobal('innerHeight', 900)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        notifyResize = (): void => {
          const content = observedElements.find((element) =>
            element.matches('.hover-card__content'),
          )
          if (!content) throw new Error('Card content was not observed')
          callback([{ target: content } as ResizeObserverEntry], this as ResizeObserver)
        }
      }
      observe(element: Element): void {
        observedElements.push(element)
      }
      unobserve(): void {}
      disconnect(): void {}
    },
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.matches('.hover-card, .hover-card__content')) {
      const naturalHeight = this.textContent?.includes('Loaded details') ? 292 : 50
      const inlineCap = Number.parseFloat(this.matches('.hover-card') ? this.style.maxHeight : '')
      return new DOMRect(0, 0, 300, Math.min(naturalHeight, inlineCap || Infinity))
    }
    return new DOMRect(800, 600, 140, 26)
  })
  vi.useFakeTimers()
  const frames = stubAnimationFrames()
  render(
    <HoverCardProvider>
      <AsyncCardAnchor />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Async anchor' }), { clientX: 850 })
  act(() => vi.advanceTimersByTime(0))
  const card = screen.getByRole('dialog')
  expect(observedElements).toContain(card.querySelector('.hover-card__content'))
  expect(card.style.top).toBe('632px')
  const initialHeight = card.getBoundingClientRect().height

  act(() => vi.advanceTimersByTime(100))
  expect(card.getBoundingClientRect().height).toBeGreaterThan(initialHeight)
  act(() => notifyResize())
  expect(card.style.top).toBe('302px')
  expect(card.style.maxHeight).toBe('')
  expect(frames).toHaveLength(0)
})

it('keeps a too-tall card capped after measuring its displayed box again', () => {
  let notifyResize = (): void => {}
  vi.useFakeTimers()
  vi.stubGlobal('innerWidth', 1440)
  vi.stubGlobal('innerHeight', 900)
  const frames = stubAnimationFrames()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        notifyResize = (): void => callback([], this as ResizeObserver)
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.matches('.hover-card__content')) return new DOMRect(0, 0, 300, 600)
    if (this.matches('.hover-card')) {
      const inlineCap = Number.parseFloat(this.style.maxHeight)
      return new DOMRect(0, 0, 300, Math.min(600, inlineCap || Infinity))
    }
    return new DOMRect(100, screen.queryByTestId('inserted-content') ? 700 : 323, 200, 32)
  })
  function TallCardAnchor(): React.JSX.Element {
    const [isShifted, setIsShifted] = useState(false)
    const hover = useHoverCard(
      createHoverCard({ kind: 'item', delayMs: 0, render: () => 'Tall card' }),
    )
    return (
      <>
        <button onClick={() => setIsShifted((isCurrentShifted) => !isCurrentShifted)}>
          Move anchor
        </button>
        {isShifted && <div data-testid="inserted-content">New content above</div>}
        <button {...hover.actingProps}>Tall anchor</button>
      </>
    )
  }
  render(
    <HoverCardProvider>
      <TallCardAnchor />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Tall anchor' }), { clientX: 150 })
  act(() => vi.advanceTimersByTime(0))
  const card = screen.getByRole('dialog')
  expect(card.style.top).toBe('361px')
  expect(card.style.maxHeight).toBe('531px')

  act(() => notifyResize())
  const measuredFrame = frames.shift()
  if (!measuredFrame) throw new Error('Card resize did not queue a placement')
  act(() => measuredFrame(0))
  expect(card.style.maxHeight).toBe('531px')
  expect(card.style.top).toBe('361px')
  act(() => notifyResize())
  const repeatedFrame = frames.shift()
  if (!repeatedFrame) throw new Error('Card resize did not queue a placement')
  act(() => repeatedFrame(16))
  expect(card.style.maxHeight).toBe('531px')
  expect(
    Number.parseFloat(card.style.top) + card.getBoundingClientRect().height,
  ).toBeLessThanOrEqual(892)

  fireEvent.click(screen.getByRole('button', { name: 'Move anchor' }))
  act(() => notifyResize())
  const movedFrame = frames.shift()
  if (!movedFrame) throw new Error('Unpinned card did not watch its anchor')
  act(() => movedFrame(0))
  expect(card.style.top).toBe('94px')
  expect(card.style.maxHeight).toBe('')
  expect(
    Number.parseFloat(card.style.top) + card.getBoundingClientRect().height,
  ).toBeLessThanOrEqual(694)

  fireEvent.click(screen.getByRole('button', { name: 'Move anchor' }))
  act(() => notifyResize())
  const restoredFrame = frames.shift()
  if (!restoredFrame) throw new Error('Unpinned card stopped watching its anchor')
  act(() => restoredFrame(16))
  expect(card.style.top).toBe('361px')
  expect(card.style.maxHeight).toBe('531px')
})

it('keeps floating and preview card widths equal across viewport changes', async () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <CardHarness />
      <HoverCardPreview>Preview facts</HoverCardPreview>
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByRole('button', { name: 'Item anchor' }))
  await act(() => vi.runAllTimersAsync())
  const card = screen.getByRole('dialog')
  const preview = screen.getByText('Preview facts').closest<HTMLElement>('.hover-card')!
  for (const width of [1440, 768, 436, 375, 16, 8, 1024]) {
    vi.stubGlobal('innerWidth', width)
    fireEvent.resize(window)
    const expectedWidth = Math.max(0, Math.min(420, width - 16))
    expect(card.style.width).toBe(`${expectedWidth}px`)
    expect(preview.style.width).toBe(card.style.width)
  }
})

it('places a menu card beside its edge, flips left, and omits it when neither side fits', () => {
  const rightMenu = fixedRect({ x: 400, y: 32, width: 268, height: 320 })
  const leftMenu = fixedRect({ x: 650, y: 32, width: 268, height: 320 })
  const narrowMenu = fixedRect({ x: 4, y: 32, width: 268, height: 320 })
  expect(positionedCardBeside(rightMenu, 180, 1440, 768)).toEqual({
    left: 676,
    top: 32,
  })
  expect(positionedCardBeside(leftMenu, 180, 1024, 768)).toEqual({
    left: 222,
    top: 32,
  })
  expect(positionedCardBeside(narrowMenu, 180, 375, 768)).toBeNull()
  expect(
    positionedCardBeside(fixedRect({ x: 400, y: 200, width: 268, height: 32 }), 800, 1440, 900),
  ).toEqual({
    left: 676,
    top: 200,
  })
})

it('places keyboard row cards beside the name cell and falls back below narrow rows', () => {
  const rowRect = fixedRect({ x: 400, y: 200, width: 500, height: 32 })
  const measurements = {
    anchorRect: rowRect,
    pointerX: null,
    isRow: true,
    cardWidth: 300,
    cardHeight: 180,
    viewportWidth: 1024,
    viewportHeight: 768,
  }
  expect(
    positionedCard({
      ...measurements,
      besideRect: fixedRect({ x: 400, y: 205.75, width: 220, height: 20 }),
    }),
  ).toMatchObject({ left: 628, top: 238 })
  expect(
    positionedCard({
      ...measurements,
      besideRect: fixedRect({ x: 650, y: 205.75, width: 220, height: 20 }),
    }),
  ).toMatchObject({ left: 342, top: 238 })
  expect(
    positionedCard({
      ...measurements,
      anchorRect: fixedRect({ x: 400, y: 700, width: 500, height: 32 }),
      besideRect: fixedRect({ x: 400, y: 705.75, width: 220, height: 20 }),
    }),
  ).toMatchObject({ left: 628, top: 514 })
  expect(
    positionedCard({
      ...measurements,
      anchorRect: fixedRect({ x: 8, y: 200, width: 359, height: 32 }),
      besideRect: fixedRect({ x: 8, y: 200, width: 359, height: 32 }),
      viewportWidth: 375,
    }),
  ).toMatchObject({ left: 8, top: 238 })
})

it.each([
  { viewportWidth: 1024, rowLeft: 400, expectedLeft: 528, expectedTop: 238, openBy: 'focus' },
  { viewportWidth: 1024, rowLeft: 650, expectedLeft: 342, expectedTop: 238, openBy: 'focus' },
  { viewportWidth: 375, rowLeft: 8, expectedLeft: 8, expectedTop: 238, openBy: 'focus' },
  { viewportWidth: 1024, rowLeft: 400, expectedLeft: 528, expectedTop: 238, openBy: 'pin key' },
  { viewportWidth: 1024, rowLeft: 400, expectedLeft: 489, expectedTop: 238, openBy: 'pointer' },
])(
  'places a $openBy row card beside its name cell or falls back at $viewportWidth px from $rowLeft',
  ({ viewportWidth, rowLeft, expectedLeft, expectedTop, openBy }) => {
    vi.stubGlobal('innerWidth', viewportWidth)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.matches('.ledger-row'))
        return new DOMRect(rowLeft, 200, viewportWidth === 1024 ? 268 : 359, 32)
      if (this.matches('.ledger-cell--primary'))
        return new DOMRect(rowLeft, 205.75, viewportWidth === 1024 ? 120 : 359, 20)
      if (this.matches('.hover-card, .hover-card__content')) return new DOMRect(0, 0, 300, 180)
      return new DOMRect(0, 0, 100, 28)
    })
    vi.useFakeTimers()
    render(
      <HoverCardProvider>
        <LedgerTable
          columns={[
            {
              key: 'name',
              label: 'Name',
              isPrimary: true,
              minWidth: 120,
              sortValue: (row) => row.name,
              render: (row) => row.name,
            },
          ]}
          rowCount={1}
          rowAt={() => ({ id: 1, name: 'Belt' })}
          rowKey={(row) => row.id}
          onRowActivate={vi.fn()}
          hoverCard={(row) => createHoverCard({ kind: 'item', delayMs: 0, render: () => row.name })}
          isVirtualized={false}
        />
      </HoverCardProvider>,
    )
    const row = screen.getByRole('row', { name: 'Belt' })
    if (openBy === 'pointer') fireEvent.mouseEnter(row, { clientX: 475 })
    else {
      if (openBy === 'focus') focusWithNavigationKey(row, 'ArrowDown')
      else act(() => row.focus())
      if (openBy === 'pin key') tapPinKey(row)
    }
    act(() => vi.runOnlyPendingTimers())
    const card = screen.getByRole('dialog')
    expect(Number.parseFloat(card.style.left)).toBe(expectedLeft)
    expect(Number.parseFloat(card.style.top)).toBe(expectedTop)
  },
)

it('closes an unpinned card when its anchor unmounts', () => {
  vi.useFakeTimers()
  const view = render(
    <HoverCardProvider>
      <CardHarness />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByText('Item anchor'))
  act(() => vi.advanceTimersByTime(260))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  view.rerender(
    <HoverCardProvider>
      <span>Removed</span>
    </HoverCardProvider>,
  )
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('keeps a pinned card when its anchor unmounts until Escape closes it', () => {
  vi.useFakeTimers()
  const view = render(
    <HoverCardProvider>
      <CardHarness />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByText('Item anchor'))
  act(() => vi.advanceTimersByTime(260))
  tapPinKey(document)
  expect(screen.getAllByRole('dialog')[0]).toHaveClass('hover-card--pinned')
  view.rerender(
    <HoverCardProvider>
      <span>Removed</span>
    </HoverCardProvider>,
  )
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('lets Escape pass through a pointer-opened hint without dismissing or pinning it', () => {
  vi.useFakeTimers()
  const onEscape = vi.fn()
  render(
    <HoverCardProvider>
      <button data-tip="Hint" onKeyDown={onEscape}>
        Help
      </button>
    </HoverCardProvider>,
  )
  fireEvent.mouseOver(screen.getByText('Help'))
  act(() => vi.advanceTimersByTime(260))
  tapPinKey(screen.getByText('Help'))
  expect(screen.getByRole('tooltip')).not.toHaveClass('hover-card--pinned')
  fireEvent.keyDown(screen.getByText('Help'), { key: 'Escape' })
  expect(onEscape).toHaveBeenCalled()
  expect(screen.getByRole('tooltip')).toBeInTheDocument()
  fireEvent.mouseOut(screen.getByText('Help'))
  expect(screen.queryByRole('tooltip')).toBeNull()
})

function NameAnchor({
  name = 'Quest name',
  children,
  ...options
}: Partial<HoverCard> & { name?: string; children?: ReactNode }): React.JSX.Element {
  const { nameProps, keyboardProps } = useHoverCard(
    createHoverCard({ kind: 'quest', delayMs: 120, render: () => `${name} details`, ...options }),
  )
  return (
    <span tabIndex={0} {...keyboardProps} {...nameProps}>
      {name}
      {children}
    </span>
  )
}

function clickWithMouse(element: Element): void {
  fireEvent.pointerDown(element)
  fireEvent.mouseDown(element)
  fireEvent.pointerUp(element)
  fireEvent.mouseUp(element)
  fireEvent.click(element, { detail: 1 })
}

function cardTexts(): (string | null)[] {
  return [...document.querySelectorAll('.hover-card__content')].map((card) => card.textContent)
}

it('closes a name’s open card with a click and opens it with the next, until the mouse leaves', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <NameAnchor />
    </HoverCardProvider>,
  )
  const name = screen.getByText('Quest name')
  fireEvent.mouseEnter(name)
  act(() => vi.advanceTimersByTime(120))
  expect(cardTexts()).toEqual(['Quest name details'])
  clickWithMouse(name)
  expect(cardTexts()).toEqual([])
  act(() => vi.runAllTimers())
  expect(cardTexts()).toEqual([])
  clickWithMouse(name)
  expect(cardTexts()).toEqual(['Quest name details'])
  expect(screen.getByRole('dialog')).not.toHaveClass('hover-card--pinned')
  fireEvent.mouseLeave(name)
  expect(cardTexts()).toEqual([])
  clickWithMouse(name)
  clickWithMouse(name)
  fireEvent.mouseLeave(name)
  fireEvent.mouseEnter(name)
  act(() => vi.advanceTimersByTime(120))
  expect(cardTexts()).toEqual(['Quest name details'])
})

it('opens a name’s card at once when the click comes before the hover delay is over', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <NameAnchor />
    </HoverCardProvider>,
  )
  const name = screen.getByText('Quest name')
  fireEvent.mouseEnter(name)
  act(() => vi.advanceTimersByTime(60))
  clickWithMouse(name)
  expect(cardTexts()).toEqual(['Quest name details'])
  act(() => vi.runAllTimers())
  expect(cardTexts()).toEqual(['Quest name details'])
})

it('leaves a card open that the hover delay opened between the press and the click', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <NameAnchor />
    </HoverCardProvider>,
  )
  const name = screen.getByText('Quest name')
  fireEvent.mouseEnter(name)
  fireEvent.pointerDown(name)
  fireEvent.mouseDown(name)
  act(() => vi.advanceTimersByTime(120))
  fireEvent.click(name, { detail: 1 })
  expect(cardTexts()).toEqual(['Quest name details'])
})

it('opens a clicked name’s card in its loading state, and keeps it closed once closed', async () => {
  vi.useFakeTimers()
  let finishPrefetch!: () => void
  const prefetch = vi.fn(() => new Promise<void>((resolve) => (finishPrefetch = resolve)))
  render(
    <HoverCardProvider>
      <NameAnchor prefetch={prefetch} />
    </HoverCardProvider>,
  )
  const name = screen.getByText('Quest name')
  clickWithMouse(name)
  expect(cardTexts()).toEqual(['Quest name details'])
  expect(prefetch).toHaveBeenCalledOnce()
  clickWithMouse(name)
  expect(cardTexts()).toEqual([])
  await act(async () => finishPrefetch())
  act(() => vi.runAllTimers())
  expect(cardTexts()).toEqual([])
})

function renderCardWithName(): HTMLElement {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <NameAnchor name="Outer" delayMs={0} render={() => <NameAnchor name="Inner" />} />
    </HoverCardProvider>,
  )
  const outer = screen.getByText('Outer')
  fireEvent.mouseEnter(outer)
  act(() => vi.advanceTimersByTime(0))
  tapPinKey(document)
  return outer
}

it('closes and opens the card of a name inside a pinned card, which stays pinned', () => {
  renderCardWithName()
  const inner = screen.getByText('Inner')
  fireEvent.mouseEnter(inner)
  act(() => vi.advanceTimersByTime(120))
  expect(cardTexts()).toEqual(['Inner', 'Inner details'])
  clickWithMouse(inner)
  expect(cardTexts()).toEqual(['Inner'])
  clickWithMouse(inner)
  expect(cardTexts()).toEqual(['Inner', 'Inner details'])
  clickWithMouse(inner)
  expect(cardTexts()).toEqual(['Inner'])
  expect(document.querySelector('.hover-card')).toHaveClass('hover-card--pinned')
})

it('closes a pinned card from a click on its own name', () => {
  const outer = renderCardWithName()
  expect(document.querySelector('.hover-card--pinned')).toHaveFocus()
  clickWithMouse(outer)
  expect(cardTexts()).toEqual([])
  expect(outer).toHaveFocus()
})

it('opens a name’s card over one pinned elsewhere', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <NameAnchor name="First" />
      <NameAnchor name="Second" />
    </HoverCardProvider>,
  )
  fireEvent.mouseEnter(screen.getByText('First'))
  act(() => vi.advanceTimersByTime(120))
  tapPinKey(document)
  clickWithMouse(screen.getByText('Second'))
  expect(cardTexts()).toEqual(['Second details'])
})

it.each(['{Enter}', ' '])('opens and closes a focused name’s card with %s', async (key) => {
  render(
    <HoverCardProvider>
      <NameAnchor delayMs={100_000} />
    </HoverCardProvider>,
  )
  await userEvent.tab()
  expect(screen.getByText('Quest name')).toHaveFocus()
  for (const texts of [['Quest name details'], [], ['Quest name details']]) {
    await userEvent.keyboard(key)
    expect(cardTexts()).toEqual(texts)
  }
  await userEvent.tab()
  expect(cardTexts()).toEqual([])
})

it('reopens a dismissed name on mouse return but keeps Alt and focus inside it from reopening it', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <NameAnchor>
        <button>Badge</button>
      </NameAnchor>
    </HoverCardProvider>,
  )
  const name = screen.getByText('Quest name')
  const badge = screen.getByRole('button', { name: 'Badge' })
  focusWithNavigationKey(name)
  fireEvent.mouseEnter(name)
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getByRole('dialog')).toBeInTheDocument()

  expectReopenOnMouseReturn(name, 'dialog', 120)
  fireEvent.keyDown(name, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  moveMouse(name, badge)
  moveMouse(badge, name)
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.mouseLeave(name)
  expect(name).toHaveFocus()
  fireEvent.mouseEnter(name)
  act(() => vi.advanceTimersByTime(120))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  fireEvent.mouseLeave(name)
  expect(screen.queryByRole('dialog')).toBeNull()
  tapPinKey(name)
  act(() => vi.runAllTimers())
  expect(screen.queryByRole('dialog')).toBeNull()
  focusWithNavigationKey(badge)
  expect(badge).toHaveFocus()
  focusWithNavigationKey(name)
  act(() => vi.runAllTimers())
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(name).toHaveFocus()
})

it('opens a name’s card with a click after Escape has closed it', async () => {
  render(
    <HoverCardProvider>
      <NameAnchor delayMs={0} />
    </HoverCardProvider>,
  )
  const name = screen.getByText('Quest name')
  await userEvent.tab()
  await waitFor(() => expect(cardTexts()).toEqual(['Quest name details']))
  await userEvent.keyboard('{Escape}')
  expect(cardTexts()).toEqual([])
  clickWithMouse(name)
  expect(cardTexts()).toEqual(['Quest name details'])
})

it('never pins a hint, from its focused name or while it is open', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <NameAnchor kind="hint" />
    </HoverCardProvider>,
  )
  const name = screen.getByText('Quest name')
  act(() => name.focus())
  tapPinKey(name)
  act(() => vi.runAllTimers())
  expect(cardTexts()).toEqual([])
  clickWithMouse(name)
  tapPinKey(name)
  expect(screen.getByRole('tooltip')).not.toHaveClass('hover-card--pinned')
})

it.each(['actingProps', 'keyboardProps'] as const)(
  'opens and pins only the card of what has the focus, never the one of the %s around it',
  (rowProps) => {
    vi.useFakeTimers()
    function Row(): React.JSX.Element {
      const anchor = useHoverCard(
        createHoverCard({ kind: 'item', delayMs: 0, render: () => 'Row details' }),
      )
      return (
        <div role="row" tabIndex={0} {...anchor[rowProps]}>
          <NameAnchor name="Badge" kind="hint" />
        </div>
      )
    }
    render(
      <HoverCardProvider>
        <Row />
      </HoverCardProvider>,
    )
    const cardTextsOnFocus = (element: HTMLElement): (string | null)[] => {
      focusWithNavigationKey(element)
      act(() => vi.runAllTimers())
      return cardTexts()
    }
    const row = screen.getByRole('row')
    const badge = screen.getByText('Badge')
    expect(cardTextsOnFocus(row)).toEqual(['Row details'])
    expect(cardTextsOnFocus(badge)).toEqual(['Badge details'])
    tapPinKey(badge)
    act(() => vi.runAllTimers())
    expect(cardTexts()).toEqual(['Badge details'])
    expect(cardTextsOnFocus(row)).toEqual(['Row details'])
    tapPinKey(row)
    expect(document.querySelector('.hover-card')).toHaveClass('hover-card--pinned')
  },
)

it('keeps a click on a name from what is around it', () => {
  const act = vi.fn()
  render(
    <HoverCardProvider>
      <div onClick={act}>
        <NameAnchor />
      </div>
    </HoverCardProvider>,
  )
  clickWithMouse(screen.getByText('Quest name'))
  expect(cardTexts()).toEqual(['Quest name details'])
  expect(act).not.toHaveBeenCalled()
})

it('shows the card of the nearest name under the pointer, going in and coming back', () => {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <NameAnchor name="Long name">
        <NameAnchor name="Badge" />
      </NameAnchor>
    </HoverCardProvider>,
  )
  const badge = screen.getByText('Badge')
  const name = badge.parentElement!
  fireEvent.mouseOver(name)
  act(() => vi.advanceTimersByTime(120))
  expect(cardTexts()).toEqual(['Long name details'])
  fireEvent.mouseOut(name, { relatedTarget: badge })
  fireEvent.mouseOver(badge, { relatedTarget: name })
  act(() => vi.advanceTimersByTime(120))
  expect(cardTexts()).toEqual(['Badge details'])
  fireEvent.mouseOut(badge, { relatedTarget: name })
  fireEvent.mouseOver(name, { relatedTarget: badge })
  act(() => vi.advanceTimersByTime(120))
  expect(cardTexts()).toEqual(['Long name details'])
  clickWithMouse(badge)
  expect(cardTexts()).toEqual(['Badge details'])
})

it.each([
  { from: 'outside the page', leave: null },
  { from: 'another element', leave: 'Before' },
])('gives a badge its own hint in a row that acts, entered from $from', ({ leave }) => {
  vi.useFakeTimers()
  const openPicker = vi.fn()
  function ActingRow(): React.JSX.Element {
    const { actingProps } = useHoverCard(
      createHoverCard({ kind: 'augment', delayMs: 0, render: () => 'Row card' }),
    )
    return (
      <div {...actingProps} onClick={openPicker}>
        Slot <NameAnchor name="Badge" delayMs={0} />
      </div>
    )
  }
  render(
    <HoverCardProvider>
      <p>Before</p>
      <ActingRow />
    </HoverCardProvider>,
  )
  const badge = screen.getByText('Badge')
  const before = leave && screen.getByText(leave)
  if (before) fireEvent.mouseOut(before, { relatedTarget: badge })
  fireEvent.mouseOver(badge, { relatedTarget: before })
  act(() => vi.runAllTimers())
  expect(cardTexts()).toEqual(['Badge details'])
  clickWithMouse(badge)
  expect(cardTexts()).toEqual([])
  expect(openPicker).not.toHaveBeenCalled()
  clickWithMouse(badge.parentElement!)
  expect(openPicker).toHaveBeenCalledOnce()
})

function tapWith(pointerType: 'touch' | 'pen', element: Element, beforeClick = () => {}): void {
  const pointer = { pointerType }
  fireEvent.pointerOver(element, pointer)
  fireEvent.pointerDown(element, pointer)
  fireEvent.pointerUp(element, pointer)
  fireEvent.pointerOut(element, pointer)
  fireEvent.mouseOver(element)
  beforeClick()
  fireEvent.mouseDown(element)
  fireEvent.mouseUp(element)
  fireEvent.click(element, { detail: 1 })
}

function reportUnmovedMouse(from: Element, to: Element): void {
  fireEvent.mouseOut(from, { relatedTarget: to })
  fireEvent.mouseOver(to, { relatedTarget: from })
  act(() => vi.runAllTimers())
}

function moveMouse(from: Element, to: Element): void {
  const mouse = { pointerType: 'mouse' }
  fireEvent.pointerOut(from, { ...mouse, relatedTarget: to })
  fireEvent.pointerOver(to, { ...mouse, relatedTarget: from })
  reportUnmovedMouse(from, to)
}

function ActingRow({ children }: { children?: ReactNode }): React.JSX.Element {
  const { actingProps } = useHoverCard(
    createHoverCard({ kind: 'item', delayMs: 260, render: () => 'Row card' }),
  )
  return <div {...actingProps}>Row {children}</div>
}

function renderNamesInRow(options: Partial<HoverCard> = {}): Record<string, HTMLElement> {
  vi.useFakeTimers()
  render(
    <HoverCardProvider>
      <p>Elsewhere</p>
      <p data-tip="A hint">Hinted</p>
      <NameAnchor name="Other" />
      <ActingRow>
        <NameAnchor {...options} />
      </ActingRow>
    </HoverCardProvider>,
  )
  const name = screen.getByText('Quest name')
  return {
    name,
    row: name.parentElement!,
    other: screen.getByText('Other'),
    elsewhere: screen.getByText('Elsewhere'),
    hinted: screen.getByText('Hinted'),
  }
}

describe.each(['touch', 'pen'] as const)('a tap with a %s', (pointerType) => {
  it.each([
    { kind: 'quest', opens: 'at once', beforeClick: () => {} },
    { kind: 'hint', opens: 'at once', beforeClick: () => {} },
    {
      kind: 'quest',
      opens: 'after the hover delay has opened it',
      beforeClick: () => act(() => vi.advanceTimersByTime(300)),
    },
  ])(
    'opens the $kind card of a name $opens, and the next tap closes it, whatever is said of a mouse that did not move',
    ({ kind, beforeClick }) => {
      const { name, row, other, elsewhere, hinted } = renderNamesInRow({ kind })
      for (const texts of [['Quest name details'], [], ['Quest name details']]) {
        tapWith(pointerType, name, beforeClick)
        expect(cardTexts()).toEqual(texts)
        if (texts.length === 0) continue
        for (const place of [elsewhere, other, hinted, row]) {
          reportUnmovedMouse(name, place)
          expect(cardTexts(), place.textContent!).toEqual(texts)
        }
      }
    },
  )

  it('closes the card of a name that is tapped open when it lands elsewhere', () => {
    const { name, other, elsewhere } = renderNamesInRow()
    tapWith(pointerType, name)
    tapWith(pointerType, other)
    expect(cardTexts()).toEqual(['Other details'])
    tapWith(pointerType, elsewhere)
    expect(cardTexts()).toEqual([])
  })

  it('leaves the card open while the page is scrolled, and to the mouse once that moves', () => {
    const { name, elsewhere, other } = renderNamesInRow()
    tapWith(pointerType, name)
    fireEvent.pointerDown(elsewhere, { pointerType })
    fireEvent.pointerCancel(elsewhere, { pointerType })
    expect(cardTexts()).toEqual(['Quest name details'])
    moveMouse(elsewhere, other)
    expect(cardTexts()).toEqual(['Other details'])
    moveMouse(other, elsewhere)
    expect(cardTexts()).toEqual([])
    tapWith(pointerType, name)
    moveMouse(name, elsewhere)
    expect(cardTexts()).toEqual([])
  })

  it('opens the card of a row that acts by hovering, which leaving closes', () => {
    const { row, elsewhere } = renderNamesInRow()
    tapWith(pointerType, row)
    expect(cardTexts()).toEqual([])
    act(() => vi.advanceTimersByTime(260))
    expect(cardTexts()).toEqual(['Row card'])
    reportUnmovedMouse(row, elsewhere)
    expect(cardTexts()).toEqual([])
  })

  it('pins a card that is tapped open with Alt, and a tap elsewhere closes it', () => {
    const { name, elsewhere } = renderNamesInRow()
    tapWith(pointerType, name)
    tapPinKey(document)
    expect(document.querySelector('.hover-card')).toHaveClass('hover-card--pinned')
    reportUnmovedMouse(name, elsewhere)
    expect(cardTexts()).toEqual(['Quest name details'])
    tapWith(pointerType, elsewhere)
    expect(cardTexts()).toEqual([])
  })
})

it('keeps a card in its loading state when an unmoved mouse is said to leave a tapped name', async () => {
  let finishPrefetch!: () => void
  const { name, elsewhere } = renderNamesInRow({
    prefetch: () => new Promise<void>((resolve) => (finishPrefetch = resolve)),
  })
  tapWith('touch', name)
  reportUnmovedMouse(name, elsewhere)
  await act(async () => finishPrefetch())
  expect(cardTexts()).toEqual(['Quest name details'])
})

it('points with the hand exactly where a click opens and closes a card', () => {
  const hoverCss = readFileSync('src/components/HoverCard/HoverCard.css', 'utf8')
  expect(hoverCss).toMatch(/\[data-toggles-card\]\s*\{\s*cursor: pointer;\s*\}/)
  function Sets(): React.JSX.Element {
    const { actingProps, nameProps, keyboardProps } = useHoverCard(
      createHoverCard({ kind: 'item', delayMs: 0, render: () => 'Card' }),
    )
    expect('onClick' in nameProps).toBe('data-toggles-card' in nameProps)
    for (const props of [actingProps, keyboardProps]) {
      expect(props).not.toHaveProperty('onClick')
      expect(props).not.toHaveProperty('data-toggles-card')
    }
    return <i />
  }
  render(<Sets />)
})
