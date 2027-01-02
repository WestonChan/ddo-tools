import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { COPY_PROBLEM_CAUSES, CopyError, type CopyProblem } from '../lib/browserCopy/copyProblems'
import { CopyProblemNotice } from './CopyProblemNotice'
import { ApiErrorNotice } from './ApiErrorNotice'

const download = [
  'The game data could not be downloaded.',
  'Check your connection, then retry.',
  'Retry',
]
const mismatch = [
  'The site has been updated.',
  'Reload the page to get the game data. If that does not help, try again in a few minutes.',
  'Reload',
]
const stopped = [
  'The game data stopped working.',
  'If it keeps happening, report it.',
  'Retry',
  'Report a bug',
]
const expected: Record<CopyProblem, string[]> = {
  'unsupported-browser': [
    'This browser cannot open the game data.',
    'Update it, or use a current Chrome, Edge, Firefox or Safari.',
  ],
  'storage-refused': stopped,
  'no-room': stopped,
  'copy-unreachable': download,
  'download-damaged': download,
  'file-missing': download,
  'download-stopped': download,
  'code-not-loaded': mismatch,
  'page-was-closed': [
    'This page keeps closing while it loads the game data.',
    'Your device may be short of memory. Close other tabs or apps, then try again.',
    'Try again',
  ],
  'other-answer-shapes': mismatch,
  'unknown-format': mismatch,
  'malformed-description': stopped,
  'would-not-open': stopped,
  'opening-too-slow': stopped,
  'worker-stopped': stopped,
  'answer-failed': stopped,
  'answer-too-slow': stopped,
}

it.each(Object.keys(COPY_PROBLEM_CAUSES) as CopyProblem[])(
  'shows the copy message and actions for %s',
  (problem) => {
    render(
      <ApiErrorNotice
        error={new CopyError(problem, 'failed /v1/items?q=visitorsearch')}
        heading="Caller heading"
        path="/v1/items"
        onRetry={vi.fn()}
      />,
    )
    const [heading, hint, button, link] = expected[problem]
    const notice = within(screen.getByRole('status'))
    expect(notice.getByText(heading)).toBeVisible()
    if (hint) expect(notice.getByText(hint)).toBeVisible()
    expect(notice.queryAllByRole('button').map((action) => action.textContent)).toEqual(
      button ? [button] : [],
    )
    expect(notice.queryAllByRole('link').map((action) => action.textContent)).toEqual(
      link ? [link] : [],
    )
    if (link) {
      const body = new URL(notice.getByRole('link').getAttribute('href')!).searchParams.get('body')
      expect(body).toContain('**Game data:**')
      expect(body).not.toMatch(/API base URL|visitorsearch/)
    }
  },
)

it('keeps Retry in place and removes the report link after confirmation', () => {
  const props = { problem: 'would-not-open', restart: vi.fn() } as const
  const { rerender } = render(<CopyProblemNotice {...props} wasReported={false} />)
  const retry = screen.getByRole('button', { name: 'Retry' })
  expect(screen.getByRole('link')).toBeVisible()
  rerender(<CopyProblemNotice {...props} wasReported />)
  expect(screen.getByText('We have been told about it.')).toBeVisible()
  expect(screen.getByRole('button')).toBe(retry)
  expect(screen.queryByRole('link')).toBeNull()
})

it('restarts before returning focus to the caller and keeps its extra actions', () => {
  const restart = vi.fn()
  const onRetry = vi.fn()
  render(
    <CopyProblemNotice
      problem="no-room"
      wasReported={false}
      restart={restart}
      onRetry={onRetry}
      additionalActions={<button type="button">Dismiss</button>}
    />,
  )
  expect(screen.getByRole('button', { name: 'Dismiss' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  expect(restart).toHaveBeenCalledBefore(onRetry)
})
