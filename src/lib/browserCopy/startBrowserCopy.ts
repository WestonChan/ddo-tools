import type { AnswerSource } from '../api/answerSource'
import { answersFromCopy } from './copyAnswers'
import type { CopyVersion, MessageFromCopy } from './copyMessages'
import { CopyError, errorText } from './copyProblems'
import { reportAnswerer, reportCopyFailure } from './copyReport'
import { startCopyWorker } from './copyWorker'
import { clearClosedPageMark, hasClosedPageMark, markCopyAsRunning } from './runningMark'
import { forgetRefusedDownloads } from './storedCopy'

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
  onCopyLost,
  wasRequested = false,
}: {
  onCopyLost: (error: CopyError) => void
  wasRequested?: boolean
}): Promise<AnswerSource> {
  try {
    if (wasRequested) clearClosedPageMark()
    else if (hasClosedPageMark()) throw new CopyError('page-was-closed', 'Waiting for a click')
    requireBrowserFeatures()
    if (wasRequested) await forgetRefusedDownloads()
    const { worker, version, stop } = await openedCopy()
    reportAnswerer({ kind: 'copy', version })
    return answersFromCopy(worker, (error) => {
      stop()
      reportAnswerer({ kind: 'no-copy', problem: error.problem, detail: error.message })
      onCopyLost(error)
    })
  } catch (error) {
    const failure =
      error instanceof CopyError ? error : new CopyError('worker-stopped', errorText(error))
    reportCopyFailure(failure, 'message')
    reportAnswerer({ kind: 'no-copy', problem: failure.problem, detail: failure.message })
    return () => Promise.reject(failure)
  }
}

function requireBrowserFeatures(): void {
  const missingFeatures = Object.entries(NEEDED_BROWSER_FEATURES)
    .filter(([, feature]) => {
      try {
        return !feature()
      } catch (error) {
        if (error instanceof DOMException && error.name === 'SecurityError')
          throw new CopyError('storage-refused', errorText(error))
        throw error
      }
    })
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
  let worker: Worker
  try {
    worker = startCopyWorker()
  } catch (error) {
    throw new CopyError('code-not-loaded', errorText(error))
  }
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
