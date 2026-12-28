import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createHoverCard, HoverCardProvider } from '../../../../components'
import { ResourceHoverAnchor } from './ResourceHoverAnchor'

afterEach(cleanup)

const card = createHoverCard({ kind: 'item', delayMs: 100_000, render: () => 'Details' })

it.each([true, false])(
  'looks the same whatever its click does, with inline text: %s',
  (hasInlineText) => {
    render(
      <HoverCardProvider>
        <ResourceHoverAnchor card={card} hasInlineText={hasInlineText}>
          Toggles
        </ResourceHoverAnchor>
        <ResourceHoverAnchor card={card} hasInlineText={hasInlineText} onOpen={() => {}}>
          Opens
        </ResourceHoverAnchor>
      </HoverCardProvider>,
    )
    const [toggles, opens] = screen.getAllByRole('button')
    expect(opens.className).toBe(toggles.className)
    expect([toggles.tabIndex, opens.tabIndex]).toEqual([0, 0])
    for (const attribute of ['data-toggles-card', 'aria-expanded']) {
      expect(toggles).toHaveAttribute(attribute)
      expect(opens).not.toHaveAttribute(attribute)
    }
  },
)

it.each(['{Enter}', ' ', 'click'])(
  'opens what it names with %s, and never its card',
  async (act) => {
    const onOpen = vi.fn()
    render(
      <HoverCardProvider>
        <ResourceHoverAnchor card={card} hasInlineText onOpen={onOpen}>
          Opens
        </ResourceHoverAnchor>
      </HoverCardProvider>,
    )
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Opens' })).toHaveFocus()
    if (act === 'click') await userEvent.click(screen.getByRole('button'))
    else await userEvent.keyboard(act)
    expect(onOpen).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()
  },
)
