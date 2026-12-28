import { useId, useRef, useState, type JSX } from 'react'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHoverCard, HoverCardProvider, useHoverCard } from './HoverCard'
import { tapPinKey } from '../test/tapPinKey'
import { AnchoredMenu, type AnchoredMenuPlacement } from './AnchoredMenu'

function ChoiceWithCard(): JSX.Element {
  const anchor = useHoverCard(
    createHoverCard({
      kind: 'item',
      delayMs: 0,
      render: () => <button type="button">Read details</button>,
    }),
  )
  return (
    <button type="button" {...anchor.actingProps}>
      Choice
    </button>
  )
}

interface MenuWithToggleProps {
  children?: React.ReactNode
  selectedRowLabel?: string
  placement?: AnchoredMenuPlacement
  widthPx?: number | 'anchor'
}

function MenuWithToggle({
  children,
  selectedRowLabel,
  placement = 'below',
  widthPx = 200,
}: MenuWithToggleProps): JSX.Element {
  const menuId = useId()
  const anchorRef = useRef<HTMLButtonElement | null>(null)
  const [isOpen, setIsOpen] = useState(true)
  return (
    <div tabIndex={-1}>
      <button ref={anchorRef} type="button" onClick={() => setIsOpen((wasOpen) => !wasOpen)}>
        Toggle menu
      </button>
      <p>Outside text</p>
      <button type="button">Outside button</button>
      {isOpen && (
        <AnchoredMenu
          id={menuId}
          anchorRef={anchorRef}
          placement={placement}
          widthPx={widthPx}
          label="Example menu"
          onClose={() => setIsOpen(false)}
        >
          {['First row', 'Second row'].map((rowLabel) => (
            <button
              key={rowLabel}
              type="button"
              className="anchored-menu-row"
              aria-current={rowLabel === selectedRowLabel || undefined}
            >
              {rowLabel}
            </button>
          ))}
          <button type="button" className="anchored-menu-row" onClick={() => setIsOpen(false)}>
            Pick and close
          </button>
          {children}
          <p>Menu note</p>
        </AnchoredMenu>
      )}
    </div>
  )
}

function MenuFilledLater({ rowLabel }: { rowLabel: string | null }): JSX.Element {
  const anchorRef = useRef<HTMLButtonElement | null>(null)
  return (
    <div>
      <button ref={anchorRef} type="button" autoFocus>
        Open choices
      </button>
      <button type="button">Clear</button>
      <AnchoredMenu
        id="late-menu"
        anchorRef={anchorRef}
        placement="below"
        widthPx={200}
        label="Late menu"
        onClose={() => {}}
      >
        {rowLabel ? (
          <button key={rowLabel} type="button">
            {rowLabel}
          </button>
        ) : (
          <p role="status">Loading</p>
        )}
      </AnchoredMenu>
    </div>
  )
}

function exampleMenu(): HTMLElement | null {
  return screen.queryByRole('group', { name: 'Example menu' })
}

describe('AnchoredMenu', () => {
  it('closes on a mousedown outside the menu', async () => {
    render(<MenuWithToggle />)
    expect(exampleMenu()).toBeInTheDocument()

    await userEvent.click(screen.getByText('Outside text'))

    expect(exampleMenu()).not.toBeInTheDocument()
  })

  it('returns to an ordinary menu anchor after pinning from a field', async () => {
    render(
      <HoverCardProvider>
        <MenuWithToggle>
          <input aria-label="Search" />
          <ChoiceWithCard />
        </MenuWithToggle>
      </HoverCardProvider>,
    )
    const search = screen.getByRole('textbox')
    await userEvent.click(search)
    const choice = screen.getByRole('button', { name: 'Choice' })
    await userEvent.hover(choice)
    const card = await screen.findByRole('dialog')
    tapPinKey(search)
    expect(card).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(choice).toHaveFocus()
    expect(exampleMenu()).toBeVisible()
  })

  it('keeps the menu through pinning and reading a choice card until the second Escape', async () => {
    render(
      <HoverCardProvider>
        <MenuWithToggle>
          <ChoiceWithCard />
        </MenuWithToggle>
      </HoverCardProvider>,
    )
    await userEvent.tab()
    await userEvent.tab()
    await userEvent.tab()
    const choice = screen.getByRole('button', { name: 'Choice' })
    expect(choice).toHaveFocus()
    const card = await screen.findByRole('dialog')
    tapPinKey(choice)
    expect(card).toHaveFocus()
    expect(screen.getByRole('group')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Read details' }))
    expect(screen.getByRole('group')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(choice).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('group')).toBeNull()
    expect(screen.getByRole('button', { name: 'Toggle menu' })).toHaveFocus()
  })

  it('closes on Escape without reaching document-level listeners, returning focus to the anchor', async () => {
    const documentKeydownListener = vi.fn()
    document.addEventListener('keydown', documentKeydownListener)
    render(<MenuWithToggle />)

    await userEvent.keyboard('{Escape}')
    document.removeEventListener('keydown', documentKeydownListener)

    expect(exampleMenu()).not.toBeInTheDocument()
    expect(documentKeydownListener).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Toggle menu' })).toHaveFocus()
  })

  it('stays open when a row inside the menu is clicked', async () => {
    render(<MenuWithToggle />)

    await userEvent.click(screen.getByRole('button', { name: 'First row' }))

    expect(exampleMenu()).toBeInTheDocument()
  })

  it('leaves the anchor to toggle the menu instead of treating it as an outside click', async () => {
    render(<MenuWithToggle />)

    await userEvent.click(screen.getByRole('button', { name: 'Toggle menu' }))
    expect(exampleMenu()).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Toggle menu' }))
    expect(exampleMenu()).toBeInTheDocument()
  })

  it('carries the id its trigger points at', () => {
    render(<MenuWithToggle />)
    expect(exampleMenu()?.id).toBeTruthy()
  })
})

describe('AnchoredMenu focus', () => {
  it('takes focus once it gains something to focus, and again after losing it all', () => {
    const { rerender } = render(<MenuFilledLater rowLabel={null} />)
    const anchor = screen.getByRole('button', { name: 'Open choices' })
    expect(anchor).toHaveFocus()

    rerender(<MenuFilledLater rowLabel="Retry" />)
    expect(screen.getByRole('button', { name: 'Retry' })).toHaveFocus()

    rerender(<MenuFilledLater rowLabel={null} />)
    rerender(<MenuFilledLater rowLabel="Late choice" />)
    expect(screen.getByRole('button', { name: 'Late choice' })).toHaveFocus()
  })

  it('leaves focus where the user moved it before the menu had anything to focus', () => {
    const { rerender } = render(<MenuFilledLater rowLabel={null} />)
    const clear = screen.getByRole('button', { name: 'Clear' })
    act(() => clear.focus())

    rerender(<MenuFilledLater rowLabel="Late choice" />)
    expect(clear).toHaveFocus()

    act(() => screen.getByRole('button', { name: 'Open choices' }).focus())
    rerender(<MenuFilledLater rowLabel="Later choice" />)
    expect(screen.getByRole('button', { name: 'Open choices' })).toHaveFocus()
  })

  it('moves focus to the selected row when it opens', () => {
    render(<MenuWithToggle selectedRowLabel="Second row" />)
    expect(screen.getByRole('button', { name: 'Second row' })).toHaveFocus()
  })

  it('moves focus to the first row when no row is selected', () => {
    render(<MenuWithToggle />)
    expect(screen.getByRole('button', { name: 'First row' })).toHaveFocus()
  })

  it('gives focus back without scrolling only when a click elsewhere closed it', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const { unmount } = render(<MenuWithToggle />)
    focus.mockClear()
    await userEvent.click(screen.getByText('Outside text'))
    expect(exampleMenu()).not.toBeInTheDocument()
    expect(focus.mock.contexts[0]).toBe(screen.getByRole('button', { name: 'Toggle menu' }))
    expect(focus.mock.calls[0]).toEqual([{ preventScroll: true }])
    unmount()

    render(<MenuWithToggle />)
    focus.mockClear()
    await userEvent.keyboard('{Escape}')
    expect(exampleMenu()).not.toBeInTheDocument()
    expect(focus.mock.contexts[0]).toBe(screen.getByRole('button', { name: 'Toggle menu' }))
    expect(focus.mock.calls[0]).toEqual([{ preventScroll: false }])
    focus.mockRestore()
  })

  it('returns focus to the anchor after a pick closes the menu', async () => {
    render(<MenuWithToggle />)

    await userEvent.click(screen.getByRole('button', { name: 'Pick and close' }))

    expect(exampleMenu()).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Toggle menu' })).toHaveFocus()
  })

  it('keeps focus where it was, and stays open, when a part of the menu that takes no focus is pressed', async () => {
    render(<MenuWithToggle />)

    await userEvent.click(screen.getByText('Menu note'))

    expect(exampleMenu()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'First row' })).toHaveFocus()
  })

  it('closes when focus leaves for an element outside the menu and the anchor', () => {
    render(<MenuWithToggle />)

    act(() => screen.getByRole('button', { name: 'Toggle menu' }).focus())
    expect(exampleMenu()).toBeInTheDocument()

    act(() => screen.getByRole('button', { name: 'Outside button' }).focus())
    expect(exampleMenu()).not.toBeInTheDocument()
  })
})

describe('AnchoredMenu placement', () => {
  function setViewport(widthPx: number, heightPx: number): void {
    vi.stubGlobal('innerWidth', widthPx)
    vi.stubGlobal('innerHeight', heightPx)
  }

  function stubFixedOrigin(left: number, top: number): void {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue(
      Object.assign([new DOMRect(left, top, 402, 714)], {
        item: (index: number) => (index === 0 ? new DOMRect(left, top, 402, 714) : null),
      }),
    )
  }

  function stubAnchorRect(rect: {
    top: number
    bottom: number
    left: number
    width?: number
  }): void {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      ...rect,
      right: rect.left + (rect.width ?? 100),
      width: rect.width ?? 100,
      height: rect.bottom - rect.top,
      x: rect.left,
      y: rect.top,
      toJSON: () => ({}),
    })
  }

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it.each([
    ['A', 402, 714, 0, 0, 0, 163, 240.9, 193, 130, 517],
    ['B', 402, 714, 24, 0, -24, 139, 240.9, 169, 130, 517],
    ['C', 402, 651, 103, 0, -103, 60, 240.9, 90, 130, 517],
    ['D', 402, 714, 63, 0, 0, 123, 240.9, 153, 130, 557],
    ['E', 402, 714, 0, 0, 0, 123, 240.9, 153, 130, 557],
    ['F', 241, 428, 161, -83, -161, -38, 157.9, -8, 47, 557],
    ['G', 142, 251, 260, -134, -260, -137, 106.9, -107, -4, 557],
    ['H', 402, 714, 0, 0, 0, 587, 72, 266.5, 72, 579],
    ['I', 402, 463, 291, 0, -291, 296, 72, -24.5, 72, 579],
  ] as const)(
    'keeps the client gap and dimensions in Safari state %s',
    (
      state,
      width,
      height,
      offsetTop,
      originLeft,
      originTop,
      top,
      left,
      expectedTop,
      expectedLeft,
      maxHeight,
    ) => {
      setViewport(width, height)
      vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(402)
      vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(714)
      vi.stubGlobal(
        'visualViewport',
        Object.assign(new EventTarget(), { offsetTop, offsetLeft: -originLeft }),
      )
      stubFixedOrigin(originLeft, originTop)
      const isAbove = state === 'H' || state === 'I'
      stubAnchorRect({ top, bottom: top + 26, left, width: isAbove ? 60.7 : 114.1 })
      render(<MenuWithToggle widthPx={268} />)
      const menu = exampleMenu()!
      const heightLimit = parseFloat(menu.style.maxHeight)
      const clientTop =
        originTop +
        (menu.style.top
          ? parseFloat(menu.style.top)
          : 714 - parseFloat(menu.style.bottom) - Math.min(316.5, heightLimit))
      expect({
        top: clientTop,
        left: originLeft + parseFloat(menu.style.left),
        maxHeight: heightLimit,
      }).toEqual({ top: expectedTop, left: expectedLeft, maxHeight })
      expect(menu).toHaveStyle({ width: '268px' })
    },
  )

  it.each([100, 700])(
    'copies the anchor width and position at top %s and follows resizing',
    (top) => {
      setViewport(1000, 800)
      stubAnchorRect({ top, bottom: top + 30, left: 50, width: 360 })
      render(<MenuWithToggle widthPx="anchor" />)
      const menu = exampleMenu()!
      expect(menu).toHaveStyle({ width: '360px' })
      expect(menu.style.left).toBe('50px')
      expect(top === 100 ? menu.style.top : menu.style.bottom).toBe(top === 100 ? '134px' : '104px')
      stubAnchorRect({ top, bottom: top + 30, left: 75, width: 280 })
      act(() => window.dispatchEvent(new Event('resize')))
      expect(menu).toHaveStyle({ width: '280px' })
      expect(menu.style.left).toBe('75px')
    },
  )

  it('opens below the anchor and fits its height to the room below, short of the viewport edge', () => {
    setViewport(1000, 800)
    stubAnchorRect({ top: 100, bottom: 130, left: 50 })
    render(<MenuWithToggle />)

    const menu = exampleMenu()!
    expect(menu.style.top).toBe('134px')
    expect(menu.style.bottom).toBe('')
    expect(menu.style.maxHeight).toBe('662px')
    expect(menu.style.left).toBe('50px')
  })

  it('flips above an anchor near the bottom of the viewport', () => {
    setViewport(1000, 800)
    stubAnchorRect({ top: 700, bottom: 730, left: 50 })
    render(<MenuWithToggle />)

    const menu = exampleMenu()!
    expect(menu.style.top).toBe('')
    expect(menu.style.bottom).toBe('104px')
    expect(menu.style.maxHeight).toBe('692px')
  })

  it.each(['scroll', 'resize'])(
    'keeps the opening side through %s and chooses again on reopening',
    (event) => {
      setViewport(1000, 800)
      stubAnchorRect({ top: 602, bottom: 632, left: 50 })
      const { rerender } = render(<MenuWithToggle />)
      const menu = exampleMenu()!
      expect(menu.style.top).toBe('636px')

      if (event === 'resize') setViewport(900, 800)
      stubAnchorRect({ top: 750, bottom: 780, left: 90 })
      act(() => window.dispatchEvent(new Event(event)))
      expect(menu.style.top).toBe('784px')
      expect(menu.style.left).toBe('90px')
      expect(menu.style.maxHeight).toBe(event === 'scroll' ? '160px' : '12px')
      rerender(<MenuWithToggle widthPx={240} />)
      expect(menu.style.top).toBe('784px')

      const toggle = screen.getByRole('button', { name: 'Toggle menu' })
      act(() => toggle.click())
      expect(exampleMenu()).toBeNull()
      act(() => toggle.click())
      const reopened = exampleMenu()!
      expect(reopened.style.bottom).toBe('54px')

      if (event === 'resize') setViewport(1000, 800)
      stubAnchorRect({ top: 20, bottom: 50, left: 30 })
      act(() => window.dispatchEvent(new Event(event)))
      expect(reopened.style.bottom).toBe('784px')
      expect(reopened.style.maxHeight).toBe(event === 'scroll' ? '160px' : '12px')
      setViewport(1000, 900)
      stubAnchorRect({ top: 300, bottom: 330, left: 30 })
      act(() => window.dispatchEvent(new Event('resize')))
      expect(reopened.style.bottom).toBe('604px')
      expect(reopened.style.maxHeight).toBe('292px')
    },
  )

  it.each(['above', 'below'] as const)(
    'keeps the initial room %s as the floor until the next window resize',
    (side) => {
      function setRoom(height: number, room: number): void {
        const top = side === 'above' ? room + 8 : height - room - 38
        stubAnchorRect({ top, bottom: top + 30, left: 50 })
      }
      setViewport(667, 258)
      setRoom(258, 120)
      const { rerender } = render(<MenuWithToggle />)
      const menu = exampleMenu()!
      expect(menu.style.maxHeight).toBe('120px')
      setRoom(258, 40)
      act(() => window.dispatchEvent(new Event('scroll')))
      rerender(<MenuWithToggle widthPx={240} />)
      expect(menu.style.maxHeight).toBe('120px')
      setViewport(667, 222)
      setRoom(222, 80)
      act(() => window.dispatchEvent(new Event('resize')))
      expect(menu.style.maxHeight).toBe('80px')
      setRoom(222, 20)
      act(() => window.dispatchEvent(new Event('scroll')))
      expect(menu.style.maxHeight).toBe('80px')
      expect(side === 'above' ? menu.style.bottom : menu.style.top).toBe('198px')
    },
  )

  it('never assigns a negative height when neither side has room', () => {
    setViewport(1000, 800)
    stubAnchorRect({ top: -40, bottom: 840, left: 50 })
    render(<MenuWithToggle />)

    expect(exampleMenu()!.style.maxHeight).toBe('0px')
  })

  it('keeps the menu inside the right edge of the viewport', () => {
    setViewport(400, 800)
    stubAnchorRect({ top: 100, bottom: 130, left: 200 })
    render(<MenuWithToggle widthPx={300} />)

    expect(exampleMenu()!.style.left).toBe('96px')
  })

  function MenuEndingAtAnchor(): JSX.Element {
    const anchorRef = useRef<HTMLButtonElement | null>(null)
    const lineRef = useRef<HTMLDivElement | null>(null)
    const [isOpen, setIsOpen] = useState(false)
    return (
      <div ref={lineRef} data-testid="line">
        <button ref={anchorRef} type="button" onClick={() => setIsOpen(true)}>
          Recipe 1 of 6
        </button>
        {isOpen && (
          <AnchoredMenu
            id="end-aligned-menu"
            anchorRef={anchorRef}
            endAlignedWithinRef={lineRef}
            placement="below"
            widthPx={360}
            label="Recipes"
            onClose={() => setIsOpen(false)}
          >
            <button type="button">Recipe 1</button>
          </AnchoredMenu>
        )}
      </div>
    )
  }

  function stubLineAndAnchorRects(
    line: { left: number; width: number; top?: number; height?: number },
    anchor: { top: number; right: number },
  ): void {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset.testid === 'line'
        ? new DOMRect(line.left, line.top ?? anchor.top, line.width, line.height ?? 30)
        : new DOMRect(anchor.right - 100, anchor.top, 100, 30)
    })
  }

  it.each([100, 700])(
    'ends on its anchor’s right edge at top %s, never wider than the given element, through a resize',
    (top) => {
      setViewport(1000, 800)
      stubLineAndAnchorRects({ left: 100, width: 600 }, { top, right: 700 })
      render(<MenuEndingAtAnchor />)
      act(() => screen.getByRole('button').click())
      const menu = screen.getByRole('group', { name: 'Recipes' })
      expect(menu).toHaveStyle({ width: '360px' })
      expect(menu.style.left).toBe('340px')
      expect(top === 100 ? menu.style.top : menu.style.bottom).toBe(top === 100 ? '134px' : '104px')

      stubLineAndAnchorRects({ left: 80, width: 250 }, { top, right: 330 })
      act(() => window.dispatchEvent(new Event('resize')))
      expect(menu).toHaveStyle({ width: '250px' })
      expect(menu.style.left).toBe('80px')
    },
  )

  it.each([100, 700])(
    'clears the whole element an end-aligned menu ends within at top %s',
    (top) => {
      setViewport(1000, 800)
      stubLineAndAnchorRects(
        { left: 100, width: 600, top: top - 10, height: 50 },
        { top, right: 700 },
      )
      render(<MenuEndingAtAnchor />)
      act(() => screen.getByRole('button').click())
      const menu = screen.getByRole('group', { name: 'Recipes' })
      expect(top === 100 ? menu.style.top : menu.style.bottom).toBe(top === 100 ? '144px' : '114px')
    },
  )

  it('follows visual viewport movement of the whole end-aligned line until unmount', () => {
    setViewport(402, 714)
    const viewport = new EventTarget()
    vi.stubGlobal('visualViewport', viewport)
    const remove = vi.spyOn(viewport, 'removeEventListener')
    stubFixedOrigin(-20, -30)
    stubLineAndAnchorRects({ left: 0, width: 300, top: 100, height: 50 }, { top: 110, right: 300 })
    const { unmount } = render(<MenuEndingAtAnchor />)
    act(() => screen.getByRole('button').click())
    const menu = screen.getByRole('group', { name: 'Recipes' })
    expect(menu).toHaveStyle({ top: '184px', left: '20px', width: '300px' })
    stubFixedOrigin(-40, -50)
    viewport.dispatchEvent(new Event('scroll'))
    expect(menu).toHaveStyle({ top: '204px', left: '40px' })
    stubFixedOrigin(0, 0)
    viewport.dispatchEvent(new Event('resize'))
    expect(menu).toHaveStyle({ top: '154px', left: '4px' })
    unmount()
    expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function))
    expect(remove).toHaveBeenCalledWith('resize', expect.any(Function))
  })

  it('keeps an end-aligned menu inside both sides of the viewport', () => {
    setViewport(300, 800)
    stubLineAndAnchorRects({ left: -60, width: 400 }, { top: 100, right: 340 })
    render(<MenuEndingAtAnchor />)
    act(() => screen.getByRole('button').click())
    const menu = screen.getByRole('group', { name: 'Recipes' })
    expect(menu.style.left).toBe('4px')

    stubLineAndAnchorRects({ left: -200, width: 280 }, { top: 100, right: 80 })
    act(() => window.dispatchEvent(new Event('resize')))
    expect(menu.style.left).toBe('4px')
  })
})
