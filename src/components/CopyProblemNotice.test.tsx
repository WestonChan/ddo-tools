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
  'This page and the published game data do not match.',
  'One of them was updated. Reload the page. If that does not help, try again in a few minutes.',
  'Reload',
]
const stopped = [
  'The game data stopped working.',
  'Retry starts it again. If it keeps happening, report it.',
  'Retry',
  'Report a bug',
]
const expected: Record<CopyProblem, string[]> = {
  'unsupported-browser': [
    'This browser cannot open the game data.',
    'Update it, or use a current Chrome, Edge, Firefox or Safari.',
  ],
  'storage-refused': [
    'This browser does not let the site keep its game data.',
    'Leave private browsing, or allow storage for this site, then retry.',
    'Retry',
  ],
  'no-room': [
    'There is too little free space for the game data.',
    'Free some space on this device, then retry.',
    'Retry',
  ],
  'copy-unreachable': download,
  'download-damaged': download,
  'file-missing': download,
  'download-stopped': download,
  'code-not-loaded': [
    download[0],
    'The site may have been updated. Check your connection, then reload.',
    'Reload',
  ],
  'page-was-closed': [
    'The browser closed this page while the game data was open.',
    'It may have run out of memory. Close other tabs or apps, then open the game data again.',
    'Open the game data again',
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

it('restarts before returning focus to the caller and keeps its extra actions', () => {
  const restart = vi.fn()
  const onRetry = vi.fn()
  render(
    <CopyProblemNotice
      problem="no-room"
      restart={restart}
      onRetry={onRetry}
      additionalActions={<button type="button">Dismiss</button>}
    />,
  )
  expect(screen.getByRole('button', { name: 'Dismiss' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  expect(restart).toHaveBeenCalledBefore(onRetry)
})
