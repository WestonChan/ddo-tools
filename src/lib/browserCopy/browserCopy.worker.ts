import type { DownloadProgress, MessageFromCopy, QuestionForCopy } from './copyMessages'
import { COPY_RULES } from './copyRules'
import { CopyError, errorText } from './copyProblems'
import { openedApi, type GameDataApi } from './openedApi'
import type { PairDescription } from './pairDescription'
import { downloadPublishedFile, fetchPublishedDescription } from './publishedPair'
import {
  downloadRefusal,
  dropStoredPair,
  filesKey,
  forgetRefusedDownloads,
  storageFailure,
  hasFilesOf,
  isSameVersion,
  keepOpenedPair,
  readStoredFile,
  readStoredPairs,
  renameStoredPair,
  requireRoomFor,
  setPairThatNeverOpenedAside,
  storeNextPair,
} from './storedCopy'
import type { VerifiedPair } from './verifiedFile'

const isSecondTry = self.name === 'retry' || self.name === 'reload'
const shouldReload = self.name === 'reload'
const DOWNLOAD_LOCK = 'browser-copy-download'

type ShowProgress = (progress: DownloadProgress) => void

interface OpeningAttempts {
  filesThatDidNotOpen: Set<string>
  unreadableFiles: Set<string>
  filesNotAsDescribed: Set<string>
  lastFailure: CopyError | null
}

function reportFailure(error: CopyError, outcome: 'older-data' | 'from-memory'): void {
  tellPage({ kind: 'copy-failure', problem: error.problem, detail: error.message, outcome })
}

async function openPair(pair: VerifiedPair): Promise<void> {
  tellPage({ kind: 'opening' })
  try {
    answerQuestionsWith(await openedApi(pair))
  } catch (error) {
    throw new CopyError('would-not-open', errorText(error), { cause: error })
  }
}

function reportOpened(
  { api_commit: apiCommit, dataset }: PairDescription,
  isInMemory: boolean,
): void {
  tellPage({
    kind: 'opened',
    version: {
      apiCommit,
      builtAt: dataset.built_at,
      ...(isInMemory ? { isInMemory: true as const } : {}),
    },
  })
}

function tellPage(message: MessageFromCopy, transferred: Transferable[] = []): void {
  self.postMessage(message, { transfer: transferred })
}

function answerQuestionsWith(api: GameDataApi): void {
  self.addEventListener('message', ({ data }: MessageEvent<QuestionForCopy>) => {
    const { questionNumber, pathAndQuery } = data
    try {
      const { status, location, body } = api.answer(pathAndQuery)
      tellPage({ kind: 'answered', questionNumber, status, location, body }, [body.buffer])
    } catch (error) {
      tellPage({ kind: 'could-not-answer', questionNumber, detail: errorText(error) })
    }
  })
}

async function readStoredPair(description: PairDescription): Promise<VerifiedPair | null> {
  const api = await readStoredFile(description.api)
  const database = await readStoredFile(description.database)
  return api && database && { description, api, database }
}

async function openStoredPair(attempts: OpeningAttempts): Promise<'memory' | 'stored' | null> {
  const { next, current } = await readStoredPairs()
  let failedNext: PairDescription | null = null
  const storageFailures: CopyError[] = []
  const recordFailure = (error: unknown): void => {
    storageFailures.push(storageFailure(error))
  }
  for (const description of [next, current]) {
    if (!description || attempts.filesThatDidNotOpen.has(filesKey(description))) continue
    let pair: VerifiedPair | null
    try {
      pair = await readStoredPair(description)
    } catch (error) {
      attempts.lastFailure = storageFailure(error)
      attempts.unreadableFiles.add(filesKey(description))
      continue
    }
    if (!pair) {
      attempts.filesNotAsDescribed.add(filesKey(description))
      await dropStoredPair(description).catch(recordFailure)
      continue
    }
    try {
      await openPair(pair)
    } catch (error) {
      if (!(error instanceof CopyError)) throw error
      attempts.lastFailure = error
      attempts.filesThatDidNotOpen.add(filesKey(description))
      if (isSecondTry)
        await setPairThatNeverOpenedAside(description, error.message).catch(recordFailure)
      else if (description === next) failedNext = description
      continue
    }
    if (attempts.lastFailure) {
      reportFailure(attempts.lastFailure, 'older-data')
      if (failedNext)
        await setPairThatNeverOpenedAside(failedNext, attempts.lastFailure.message).catch(
          recordFailure,
        )
    }
    for (const failure of storageFailures) reportFailure(failure, 'older-data')
    try {
      await keepOpenedPair(description)
      reportOpened(description, false)
    } catch (error) {
      reportFailure(storageFailure(error), 'from-memory')
      reportOpened(description, true)
      return 'memory'
    }
    return 'stored'
  }
  return null
}

async function downloadPair(
  description: PairDescription,
  showProgress: ShowProgress,
  destination: 'memory' | 'storage',
): Promise<VerifiedPair> {
  const storedApi =
    destination === 'memory' ? null : await readStoredFile(description.api).catch(() => null)
  const storedDatabase =
    destination === 'memory' ? null : await readStoredFile(description.database).catch(() => null)
  const totalBytes =
    (storedApi ? 0 : description.api.bytes) + (storedDatabase ? 0 : description.database.bytes)
  let receivedBytes = 0
  const countReceivedBytes = (byteCount: number): void => {
    receivedBytes += byteCount
    showProgress({
      receivedBytes,
      totalBytes,
      ...(destination === 'memory' ? { isInMemory: true as const } : {}),
    })
  }
  if (totalBytes > 0) countReceivedBytes(0)
  const cache = shouldReload ? 'reload' : destination
  return {
    description,
    api: storedApi ?? (await downloadPublishedFile(description.api, countReceivedBytes, cache)),
    database:
      storedDatabase ??
      (await downloadPublishedFile(description.database, countReceivedBytes, cache)),
  }
}

const showDownload: ShowProgress = (progress) => tellPage({ kind: 'downloading', ...progress })

async function openFromMemory(
  error: CopyError,
  description?: PairDescription,
  downloaded?: VerifiedPair,
): Promise<void> {
  if (COPY_RULES[error.problem].secondTry !== 'memory') throw error
  reportFailure(error, 'from-memory')
  const pair =
    downloaded ??
    (await downloadPair(description ?? (await publishedDescription()), showDownload, 'memory'))
  await openPair(pair)
  reportOpened(pair.description, true)
}

function publishedDescription(): Promise<PairDescription> {
  return fetchPublishedDescription(shouldReload ? 'reload' : 'no-cache')
}

async function downloadUpdate(
  attempts: OpeningAttempts,
  description: PairDescription,
  hasOpenCopy: boolean,
  showProgress: ShowProgress,
): Promise<VerifiedPair | undefined> {
  const files = filesKey(description)
  const pairs = await readStoredPairs()
  const areFilesUsable =
    !attempts.unreadableFiles.has(files) && !attempts.filesNotAsDescribed.has(files)
  if (
    areFilesUsable &&
    [pairs.current, pairs.next].some((stored) => stored && isSameVersion(stored, description))
  )
    return
  const refusal = attempts.filesNotAsDescribed.has(files)
    ? null
    : downloadRefusal(pairs, description)
  if (refusal !== null) {
    if (hasOpenCopy) return
    throw new CopyError('would-not-open', refusal)
  }
  if (areFilesUsable && hasFilesOf(pairs, description)) {
    await renameStoredPair(description)
    return
  }
  await requireRoomFor(description)
  return downloadPair(description, showProgress, 'storage')
}

async function usePublishedPair(
  attempts: OpeningAttempts,
  channel: BroadcastChannel,
  hasOpenCopy: boolean,
): Promise<void> {
  const description = await publishedDescription()
  let downloaded: VerifiedPair | undefined
  try {
    downloaded = await downloadUpdate(attempts, description, hasOpenCopy, (progress) => {
      if (!hasOpenCopy) showDownload(progress)
      channel.postMessage(progress)
    })
    if (downloaded) await storeNextPair(downloaded)
    if (hasOpenCopy || (await openStoredPair(attempts))) return
    throw attempts.lastFailure ?? new CopyError('storage-refused', 'The stored files were gone')
  } catch (error) {
    if (hasOpenCopy) throw error
    await openFromMemory(storageFailure(error), description, downloaded)
  }
}

async function openCopy(): Promise<void> {
  const attempts: OpeningAttempts = {
    filesThatDidNotOpen: new Set(),
    unreadableFiles: new Set(),
    filesNotAsDescribed: new Set(),
    lastFailure: null,
  }
  let hasOpenCopy = false
  let channel: BroadcastChannel | undefined
  try {
    if (self.name === 'click') await forgetRefusedDownloads()
    const opened = await openStoredPair(attempts)
    if (opened === 'memory') return
    hasOpenCopy = opened === 'stored'
    const progress = new BroadcastChannel(DOWNLOAD_LOCK)
    channel = progress
    if (!hasOpenCopy)
      progress.onmessage = ({ data }: MessageEvent<DownloadProgress>) => showDownload(data)
    await navigator.locks.request(DOWNLOAD_LOCK, async () => {
      progress.onmessage = null
      await usePublishedPair(attempts, progress, hasOpenCopy)
    })
  } catch (error) {
    const failure = storageFailure(error)
    if (hasOpenCopy) reportFailure(failure, 'older-data')
    else if (attempts.lastFailure?.problem === 'would-not-open') throw attempts.lastFailure
    else await openFromMemory(failure)
  } finally {
    channel?.close()
  }
}

openCopy().catch((error: unknown) =>
  tellPage({
    kind: 'not-opened',
    problem: error instanceof CopyError ? error.problem : 'would-not-open',
    detail: errorText(error),
  }),
)
