import type { AnswerSource } from '../api/answerSource'
import { answersFromCopy } from './copyAnswers'
import type { CopyVersion, MessageFromCopy } from './copyMessages'
import { CopyError, errorText } from './copyProblems'
import { reportAnswerer, reportCopyFailure } from './copyReport'
import { startCopyWorker, type CopyAttempt } from './copyWorker'
import { markCopyAsRunning } from './runningMark'

const OPENING_SILENCE_LIMIT_MS = 30_000

const NEEDED_BROWSER_FEATURES: Record<string, () => unknown> = {
  Workers: () => globalThis.Worker,
  WebAssembly: () => globalThis.WebAssembly,
  DecompressionStream: () => globalThis.DecompressionStream,
  'Web Crypto': () => crypto.subtle,
}

export async function startBrowserCopy({
  onCopyLost,
  attempt = 'first',
  wasRequested = false,
}: {
  onCopyLost: (error: CopyError) => void
  attempt?: CopyAttempt
  wasRequested?: boolean
}): Promise<AnswerSource> {
  try {
    requireBrowserFeatures()
    const { worker, version, stop } = await openedCopy(wasRequested ? 'click' : attempt)
    reportAnswerer({ kind: 'copy', version })
    return answersFromCopy(worker, (error) => {
      stop()
      onCopyLost(error)
    })
  } catch (error) {
    throw error instanceof CopyError ? error : new CopyError('worker-stopped', errorText(error))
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

async function openedCopy(attempt: CopyAttempt): Promise<OpenedCopy> {
  let worker: Worker
  try {
    worker = startCopyWorker(attempt)
  } catch (error) {
    throw new CopyError('code-not-loaded', errorText(error))
  }
  const stopMarking = markCopyAsRunning()
  worker.addEventListener('message', ({ data }: MessageEvent<MessageFromCopy>) => {
    if (data.kind === 'copy-failure')
      reportCopyFailure(new CopyError(data.problem, data.detail), data.outcome)
  })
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
            const { receivedBytes, totalBytes, isInMemory } = data
            reportAnswerer({
              kind: 'opening-copy',
              download: { receivedBytes, totalBytes, isInMemory },
            })
          }
          if (data.kind === 'opening' || data.kind === 'checking') {
            reportAnswerer({ kind: 'opening-copy', download: null })
          }
          if (data.kind === 'opened') resolve({ worker, version: data.version, stop })
          if (data.kind === 'not-opened')
            reject(new CopyError(data.problem, data.detail, { failedFiles: data.failedFiles }))
        },
        { signal: openingListeners.signal },
      )
      worker.addEventListener(
        'error',
        (event) => {
          event.preventDefault()
          reject(
            event.message
              ? new CopyError('worker-stopped', event.message)
              : new CopyError('code-not-loaded', 'The worker script did not load'),
          )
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
