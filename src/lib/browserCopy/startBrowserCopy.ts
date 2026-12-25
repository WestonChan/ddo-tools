import type { AnswerSource } from '../api/answerSource'
import { answersFromCopy } from './copyAnswers'
import type { CopyVersion, MessageFromCopy } from './copyMessages'
import { CopyError, errorText } from './copyProblems'
import { reportAnswerer } from './copyReport'
import { startCopyWorker } from './copyWorker'
import { markCopyAsRunning, takeClosedPageMark } from './runningMark'

const OPENING_SILENCE_LIMIT_MS = 30_000

const NEEDED_BROWSER_FEATURES: Record<string, () => unknown> = {
  Workers: () => globalThis.Worker,
  WebAssembly: () => globalThis.WebAssembly,
  DecompressionStream: () => globalThis.DecompressionStream,
  BroadcastChannel: () => globalThis.BroadcastChannel,
  'Cache Storage': () => globalThis.caches,
  'Web Locks': () => navigator.locks,
  'Web Crypto': () => crypto.subtle,
}

export async function startBrowserCopy({
  answerWithoutCopy,
  onCopyLost,
}: {
  answerWithoutCopy: AnswerSource
  onCopyLost: () => void
}): Promise<AnswerSource> {
  reportAnswerer({ kind: 'opening-copy', download: null })
  try {
    refuseAfterClosedPage()
    requireBrowserFeatures()
    const { worker, version, stop } = await openedCopy()
    reportAnswerer({ kind: 'copy', version })
    return answersFromCopy(worker, {
      answerWithoutCopy,
      onFailure: (error) => {
        stop()
        reportServerAnswers(error)
        onCopyLost()
      },
    })
  } catch (error) {
    reportServerAnswers(error)
    return answerWithoutCopy
  }
}

function reportServerAnswers(error: unknown): void {
  reportAnswerer({
    kind: 'server',
    problem: error instanceof CopyError ? error.problem : 'worker-stopped',
    detail: error instanceof CopyError ? error.message : errorText(error),
  })
}

function refuseAfterClosedPage(): void {
  if (takeClosedPageMark()) {
    throw new CopyError('page-was-closed', 'The next visit tries the copy again')
  }
}

function requireBrowserFeatures(): void {
  const missingFeatures = Object.entries(NEEDED_BROWSER_FEATURES)
    .filter(([, feature]) => !feature())
    .map(([featureName]) => featureName)
  if (missingFeatures.length > 0) {
    throw new CopyError('unsupported-browser', missingFeatures.join(', '))
  }
}

interface OpenedCopy {
  worker: Worker
  version: CopyVersion
  stop: () => void
}

async function openedCopy(): Promise<OpenedCopy> {
  const worker = startCopyWorker()
  let stopMarking = (): void => {}
  const stop = (): void => {
    worker.terminate()
    stopMarking()
  }
  const openingListeners = new AbortController()
  let silenceTimer: ReturnType<typeof setTimeout> | undefined
  try {
    return await new Promise((resolve, reject) => {
      const limitSilence = (): void => {
        clearTimeout(silenceTimer)
        silenceTimer = setTimeout(
          () => reject(new CopyError('opening-too-slow', 'No sign of life for 30 seconds')),
          OPENING_SILENCE_LIMIT_MS,
        )
      }
      limitSilence()
      worker.addEventListener(
        'message',
        ({ data }: MessageEvent<MessageFromCopy>) => {
          limitSilence()
          if (data.kind === 'downloading') {
            const { receivedBytes, totalBytes } = data
            reportAnswerer({ kind: 'opening-copy', download: { receivedBytes, totalBytes } })
          }
          if (data.kind === 'opening') {
            stopMarking()
            stopMarking = markCopyAsRunning()
            reportAnswerer({ kind: 'opening-copy', download: null })
          }
          if (data.kind === 'opened') resolve({ worker, version: data.version, stop })
          if (data.kind === 'not-opened') reject(new CopyError(data.problem, data.detail))
        },
        { signal: openingListeners.signal },
      )
      worker.addEventListener(
        'error',
        (event) => {
          event.preventDefault()
          reject(new CopyError('worker-stopped', event.message))
        },
        { signal: openingListeners.signal },
      )
    })
  } catch (error) {
    stop()
    throw error
  } finally {
    clearTimeout(silenceTimer)
    openingListeners.abort()
  }
}
