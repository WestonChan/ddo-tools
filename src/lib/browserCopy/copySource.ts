import { chooseAnswerSource, startAnswerSource, type AnswerSource } from '../api'
import type { CopyQueryClient } from './CopyQueryClient'
import { startBrowserCopy } from './startBrowserCopy'
import { countClosedPages, clearClosedPages, resumeClosedPage } from './runningMark'
import { CopyError } from './copyProblems'
import type { CopyAttempt } from './copyWorker'
import { currentAnswerer, reportAnswerer, reportCopyFailure } from './copyReport'
import { COPY_RULES } from './copyRules'

const WORKING_COPY_MS = 5 * 60_000
const CONNECTION_RETRY_MS = 2_000

let restartOnClick: () => void = () => {}

export function restartCopy(): void {
  restartOnClick()
}

export function chooseCopySource(queryClient: CopyQueryClient): () => void {
  let isFirstOpening = true
  let hasTriedAgain = false
  let renewal: ReturnType<typeof setTimeout> | undefined

  function showFailure(error: CopyError): void {
    reportAnswerer({ kind: 'no-copy', problem: error.problem, detail: error.message })
  }

  function afterFailure(error: CopyError): CopyAttempt | null {
    const { secondTry } = COPY_RULES[error.problem]
    const canTryAgain =
      secondTry === 'worker' ||
      secondTry === 'reload-files' ||
      (secondTry === 'connection' && navigator.onLine !== false)
    if (hasTriedAgain || !canTryAgain) {
      reportCopyFailure(error, 'message')
      showFailure(error)
      return null
    }
    hasTriedAgain = true
    reportCopyFailure(error, 'second-try')
    if (error.failedFiles) return { failedFiles: error.failedFiles }
    return secondTry === 'worker' ? 'retry' : 'reload'
  }

  function onCopyLost(error: CopyError): void {
    clearTimeout(renewal)
    const next = afterFailure(error)
    if (next) restart(next, false)
  }

  async function open(attempt: CopyAttempt, wasRequested: boolean): Promise<AnswerSource> {
    try {
      if (isFirstOpening) {
        isFirstOpening = false
        const count = countClosedPages()
        if (count === 2) throw new CopyError('page-was-closed', 'Waiting for a click')
        if (count === 1) {
          hasTriedAgain = true
          attempt = 'retry'
          reportCopyFailure(new CopyError('page-was-closed', ''), 'second-try')
        }
      }
      if (wasRequested) resumeClosedPage()
      const source = await startBrowserCopy({ attempt, wasRequested, onCopyLost })
      renewal = setTimeout(() => {
        hasTriedAgain = false
        clearClosedPages()
      }, WORKING_COPY_MS)
      return source
    } catch (error) {
      const failure = error as CopyError
      const next = afterFailure(failure)
      if (!next) return () => Promise.reject(failure)
      reportAnswerer({ kind: 'opening-copy', download: null })
      if (COPY_RULES[failure.problem].secondTry === 'connection') {
        await new Promise((resolve) => setTimeout(resolve, CONNECTION_RETRY_MS))
        if (navigator.onLine === false) {
          showFailure(failure)
          return () => Promise.reject(failure)
        }
      }
      return open(next, false)
    }
  }

  function choose(attempt: CopyAttempt, wasRequested: boolean): void {
    if (attempt === 'first') hasTriedAgain = false
    chooseAnswerSource(() => open(attempt, wasRequested))
    reportAnswerer({ kind: 'opening-copy', download: null })
  }

  function restart(attempt: CopyAttempt, wasRequested: boolean): void {
    choose(attempt, wasRequested)
    void startAnswerSource()
    void queryClient.resetQueries()
  }

  const reconnect = (): void => {
    const answerer = currentAnswerer()
    if (answerer.kind === 'no-copy' && COPY_RULES[answerer.problem].secondTry === 'connection')
      restart('first', false)
  }
  choose('first', false)
  restartOnClick = () => {
    if (currentAnswerer().kind === 'no-copy') restart('first', true)
  }
  window.addEventListener('online', reconnect)
  return () => {
    clearTimeout(renewal)
    window.removeEventListener('online', reconnect)
  }
}
