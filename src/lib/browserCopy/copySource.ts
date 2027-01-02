import { chooseAnswerSource, startAnswerSource, type AnswerSource } from '../api'
import type { CopyQueryClient } from './CopyQueryClient'
import { CopyError, errorText } from './copyProblems'
import { currentAnswerer, reportAnswerer, reportCopyFailure } from './copyReport'

let restartOnClick: () => void = () => {}

export function restartCopy(): void {
  restartOnClick()
}

export function chooseCopySource(queryClient: CopyQueryClient): () => void {
  let hasRestartedAfterLoss = false

  function restartAfterLoss(): void {
    if (hasRestartedAfterLoss) return
    hasRestartedAfterLoss = true
    restart(false)
  }

  async function startCopySource(wasRequested: boolean): Promise<AnswerSource> {
    try {
      const { startBrowserCopy } = await import('./startBrowserCopy')
      return await startBrowserCopy({ wasRequested, onCopyLost: restartAfterLoss })
    } catch (error) {
      const failure = new CopyError('code-not-loaded', errorText(error))
      reportCopyFailure(failure)
      return () => Promise.reject(failure)
    }
  }

  function choose(wasRequested: boolean): void {
    chooseAnswerSource(() => startCopySource(wasRequested))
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
