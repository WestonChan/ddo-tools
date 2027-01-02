import { answerFromServer, chooseAnswerSource, type AnswerSource } from '../api'
import type { CopyQueryClient } from './CopyQueryClient'
import { errorText } from './copyProblems'
import { reportAnswerer } from './copyReport'

export function chooseCopySource(queryClient: CopyQueryClient): void {
  chooseAnswerSource(startCopySource)

  async function startCopySource(): Promise<AnswerSource> {
    try {
      const { startBrowserCopy } = await import('./startBrowserCopy')
      return await startBrowserCopy({
        answerWithoutCopy: answerFromServer,
        onCopyLost: () => void queryClient.resetQueries(),
      })
    } catch (error) {
      reportAnswerer({ kind: 'server', problem: 'code-not-loaded', detail: errorText(error) })
      return answerFromServer
    }
  }
}
