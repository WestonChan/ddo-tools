import { chooseAnswerSource, startAnswerSource } from '../api'
import type { CopyQueryClient } from './CopyQueryClient'
import { startBrowserCopy } from './startBrowserCopy'
import type { CopyError } from './copyProblems'
import { currentAnswerer, reportAnswerer, reportCopyFailure } from './copyReport'

let restartOnClick: () => void = () => {}

export function restartCopy(): void {
  restartOnClick()
}

export function chooseCopySource(queryClient: CopyQueryClient): () => void {
  let hasRestartedAfterLoss = false

  function restartAfterLoss(error: CopyError): void {
    reportCopyFailure(error, hasRestartedAfterLoss ? 'message' : 'second-try')
    if (hasRestartedAfterLoss) return
    hasRestartedAfterLoss = true
    restart(false)
  }

  function choose(wasRequested: boolean): void {
    chooseAnswerSource(() => startBrowserCopy({ wasRequested, onCopyLost: restartAfterLoss }))
    reportAnswerer({ kind: 'opening-copy', download: null })
  }

  function restart(wasRequested: boolean): void {
    if (currentAnswerer().kind !== 'no-copy') return
    choose(wasRequested)
    void startAnswerSource()
    void queryClient.resetQueries()
  }

  const reconnect = (): void => {
    const answerer = currentAnswerer()
    if (
      answerer.kind === 'no-copy' &&
      (answerer.problem === 'copy-unreachable' || answerer.problem === 'download-stopped')
    )
      restart(false)
  }
  choose(false)
  restartOnClick = () => restart(true)
  window.addEventListener('online', reconnect)
  return () => window.removeEventListener('online', reconnect)
}
