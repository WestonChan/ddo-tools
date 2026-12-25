import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HoverCardProvider } from '../../../../components'
import type { ApiNote, JsonValue } from '../../../../lib/api'
import plagueWolfResponse from '../../queries/fixtures/feat-wild-shape-plague-wolf.json'
import smallbladeResponse from '../../queries/fixtures/item-cutthroats-smallblade-level-8.json'
import { toNotes, type NoteKind } from '../../queries/notes'
import { HintMarkContext } from '../../contexts/HintMarkContext'
import { NoteMarker } from './NoteMarker'

afterEach(cleanup)

it('formats every JSON value without losing falsy values or choosing the other kind’s field', async () => {
  const cases: Array<[JsonValue, string]> = [
    [-2, '-2'],
    [0, '0'],
    [false, 'false'],
    [true, 'true'],
    [null, 'null'],
    ['', ''],
    ['Competence', 'Competence'],
    [[], '[]'],
    [{}, '{}'],
    [[0, false, 'value'], '[0,false,"value"]'],
    [{ bonuses: [1, null], enabled: false }, '{"bonuses":[1,null],"enabled":false}'],
  ]
  const kinds = {
    game_bug: { captured: plagueWolfResponse.notes[0], prefix: 'Intended', label: '! Bug' },
    unverified: { captured: smallbladeResponse.notes[0], prefix: 'Assumed', label: '? Unverified' },
  } satisfies Record<NoteKind, unknown>
  for (const [kind, { captured, prefix, label }] of Object.entries(kinds)) {
    for (const [value, expected] of cases) {
      const [note] = toNotes(
        {
          notes: [
            {
              ...captured,
              intended: kind === 'game_bug' ? value : null,
              assumed: kind === 'unverified' ? value : null,
            } as ApiNote,
          ],
        },
        '/v1/items/example',
      )
      const { unmount } = render(<NoteMarker note={note} />, { wrapper: HoverCardProvider })
      const marker = screen.getByText(label)
      expect(marker).toHaveAttribute('tabindex', '0')
      await userEvent.click(marker)
      expect(screen.getByRole('tooltip').textContent).toBe(
        `${captured.text}\n${prefix}: ${expected}`,
      )
      unmount()
    }
  }
})

const [capturedNote] = toNotes(smallbladeResponse as { notes: ApiNote[] }, '/v1/items/example')

it('closes and opens its hint with a click or Enter', async () => {
  render(<NoteMarker note={capturedNote} />, { wrapper: HoverCardProvider })
  const marker = screen.getByRole('button', { name: '? Unverified' })
  for (const isOpen of [true, false, true]) {
    await userEvent.click(marker)
    expect(screen.queryAllByRole('tooltip')).toHaveLength(isOpen ? 1 : 0)
    expect(marker).toHaveAttribute('aria-expanded', String(isOpen))
  }
  expect(marker).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  expect(screen.queryByRole('tooltip')).toBeNull()
  await userEvent.keyboard('{Enter}')
  expect(screen.getByRole('tooltip')).toBeInTheDocument()
})

it('leaves a click to the button it stands in', async () => {
  const choose = vi.fn()
  render(
    <button onClick={choose}>
      <HintMarkContext value="insideButton">
        <NoteMarker note={capturedNote} />
      </HintMarkContext>
    </button>,
    { wrapper: HoverCardProvider },
  )
  const marker = screen.getByText('? Unverified')
  expect(marker).not.toHaveAttribute('tabindex')
  expect(marker.closest('[data-tip]')).toHaveAttribute(
    'data-tip',
    expect.stringContaining(capturedNote.text),
  )
  await userEvent.click(marker)
  expect(choose).toHaveBeenCalledOnce()
})
