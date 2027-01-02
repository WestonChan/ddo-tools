import * as Sentry from '@sentry/react'
import { reportAnswererToSentry } from '../lib/sentry'
import { reportCopyFailure } from '../lib/browserCopy/copyReport'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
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
  'Reload the page to get the game data. If reloading does not help, try again in a few minutes.',
  'Reload',
]
const stopped = [
  'The game data stopped working.',
  'If the problem continues, please report a bug.',
  'Retry',
  'Report a bug',
]
const expected: Record<CopyProblem, string[]> = {
  'unsupported-browser': [
    'This browser cannot open the game data.',
    'Update the browser, or use a current Chrome, Edge, Firefox or Safari.',
  ],
  'storage-refused': stopped,
  'storage-failed': stopped,
  'no-room': stopped,
  'copy-unreachable': download,
  'download-damaged': download,
  'file-missing': download,
  'download-stopped': download,
  'code-not-loaded': mismatch,
  'page-was-closed': [
    'This page keeps closing while loading the game data.',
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
  expect(screen.getByText('An error report was sent automatically.')).toBeVisible()
  expect(screen.getByRole('button')).toBe(retry)
  expect(screen.getByText('Report a bug')).not.toBeVisible()
  expect(screen.getByText('If the problem continues, please report a bug.')).not.toBeVisible()
  expect(screen.queryByRole('link')).toBeNull()
})

it('claims delivery only after a matching 2xx response from Sentry', () => {
  const error = new CopyError('answer-failed', 'boom')
  const stopWithoutClient = reportAnswererToSentry()
  reportCopyFailure(error, 'message')
  stopWithoutClient()
  render(<ApiErrorNotice error={error} path="/v1/items" onRetry={vi.fn()} />)
  expect(screen.getByRole('link')).toBeVisible()
  const on = vi.fn()
  vi.mocked(Sentry.getClient).mockReturnValueOnce({ on } as unknown as NonNullable<
    ReturnType<typeof Sentry.getClient>
  >)
  const stop = reportAnswererToSentry()
  try {
    reportCopyFailure(error, 'message')
    expect(on).toHaveBeenCalledWith('afterSendEvent', expect.any(Function))
    const delivered = on.mock.calls[0][1]
    const tags = { copy_problem: error.problem }
    for (const response of [{ statusCode: 429 }, {}, undefined]) {
      act(() => delivered({ tags }, response))
      expect(screen.getByRole('link')).toBeVisible()
    }
    act(() => delivered({ tags: { copy_problem: 'worker-stopped' } }, { statusCode: 200 }))
    expect(screen.getByRole('link')).toBeVisible()
    act(() => delivered({ tags }, { statusCode: 200 }))
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByText('An error report was sent automatically.')).toBeVisible()
  } finally {
    stop()
  }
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
