import { useId, useRef, useState, type JSX } from 'react'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnchoredMenu, type AnchoredMenuPlacement } from './AnchoredMenu'

interface MenuWithToggleProps {
  selectedRowLabel?: string
  placement?: AnchoredMenuPlacement
  widthPx?: number | 'anchor'
}

function MenuWithToggle({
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
  const originalInnerHeight = window.innerHeight
  const originalInnerWidth = window.innerWidth

  function setViewport(widthPx: number, heightPx: number): void {
    Object.defineProperty(window, 'innerWidth', { value: widthPx, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: heightPx, configurable: true })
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
    setViewport(originalInnerWidth, originalInnerHeight)
  })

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
      vi.restoreAllMocks()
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
      stubAnchorRect({ top: 606, bottom: 636, left: 50 })
      const { rerender } = render(<MenuWithToggle />)
      const menu = exampleMenu()!
      expect(menu.style.top).toBe('640px')

      stubAnchorRect({ top: 750, bottom: 780, left: 90 })
      act(() => window.dispatchEvent(new Event(event)))
      expect(menu.style.top).toBe('784px')
      expect(menu.style.left).toBe('90px')
      expect(menu.style.maxHeight).toBe('160px')
      rerender(<MenuWithToggle widthPx={240} />)
      expect(menu.style.top).toBe('784px')

      const toggle = screen.getByRole('button', { name: 'Toggle menu' })
      act(() => toggle.click())
      expect(exampleMenu()).toBeNull()
      act(() => toggle.click())
      const reopened = exampleMenu()!
      expect(reopened.style.bottom).toBe('54px')

      stubAnchorRect({ top: 20, bottom: 50, left: 30 })
      act(() => window.dispatchEvent(new Event(event)))
      expect(reopened.style.bottom).toBe('784px')
      expect(reopened.style.maxHeight).toBe('160px')
      setViewport(1000, 900)
      stubAnchorRect({ top: 300, bottom: 330, left: 30 })
      act(() => window.dispatchEvent(new Event('resize')))
      expect(reopened.style.bottom).toBe('604px')
      expect(reopened.style.maxHeight).toBe('292px')
    },
  )

  it('leaves room for up to 160px of content even when neither side has room', () => {
    setViewport(1000, 800)
    stubAnchorRect({ top: -40, bottom: 840, left: 50 })
    render(<MenuWithToggle />)

    expect(exampleMenu()!.style.maxHeight).toBe('160px')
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

      vi.restoreAllMocks()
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

  it('keeps an end-aligned menu inside both sides of the viewport', () => {
    setViewport(300, 800)
    stubLineAndAnchorRects({ left: -60, width: 400 }, { top: 100, right: 340 })
    render(<MenuEndingAtAnchor />)
    act(() => screen.getByRole('button').click())
    const menu = screen.getByRole('group', { name: 'Recipes' })
    expect(menu.style.left).toBe('4px')

    vi.restoreAllMocks()
    stubLineAndAnchorRects({ left: -200, width: 280 }, { top: 100, right: 80 })
    act(() => window.dispatchEvent(new Event('resize')))
    expect(menu.style.left).toBe('4px')
  })
})
