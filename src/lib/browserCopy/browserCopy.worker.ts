import type {
  CopyRecovery,
  DownloadProgress,
  MessageFromCopy,
  QuestionForCopy,
} from './copyMessages'
import { CopyError, errorText } from './copyProblems'
import { openedApi, type GameDataApi } from './openedApi'
import type { PairDescription } from './pairDescription'
import {
  downloadPublishedFile,
  fetchPublishedDescription,
  STALLED_DOWNLOAD_LIMIT_MS,
} from './publishedPair'
import {
  downloadRefusal,
  dropStoredPair,
  filesKey,
  forgetRefusedDownloads,
  StorageError,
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
import type { VerifiedFile, VerifiedPair } from './verifiedFile'

const canTryAgain = self.name === 'first' || self.name === 'click'
const shouldReload = self.name === 'reload'
const DOWNLOAD_LOCK = 'browser-copy-download'

type ShowProgress = (progress: DownloadProgress) => void

interface OpeningAttempts {
  filesThatDidNotOpen: Set<string>
  readFailuresByFiles: Map<string, CopyError>
  filesNotAsDescribed: Set<string>
  failedOpening?: CopyError
  failures: CopyError[]
}

function reportFailure(error: CopyError, outcome: CopyRecovery): void {
  tellPage({ kind: 'copy-failure', problem: error.problem, detail: error.message, outcome })
}

function openPair(pair: VerifiedPair): Promise<void> {
  const failedFiles = filesKey(pair.description)
  tellPage({ kind: 'opening' })
  return openedApi(pair).then(answerQuestionsWith, (error: unknown) => {
    throw new CopyError('would-not-open', errorText(error), { cause: error, failedFiles })
  })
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
  const recordFailure = (error: unknown): void => {
    attempts.failures.push(storageFailure(error))
  }
  for (const description of [next, current]) {
    if (!description || attempts.filesThatDidNotOpen.has(filesKey(description))) continue
    let pair: VerifiedPair | null
    try {
      pair = await readStoredPair(description)
    } catch (error) {
      const failure = storageFailure(error)
      attempts.failures.push(failure)
      attempts.readFailuresByFiles.set(filesKey(description), failure)
      continue
    }
    if (!pair) {
      attempts.filesNotAsDescribed.add(filesKey(description))
      await dropStoredPair(description).catch(recordFailure)
      continue
    }
    try {
      const opening = openPair(pair)
      pair = null
      await opening
    } catch (error) {
      if (!(error instanceof CopyError)) throw error
      attempts.failedOpening = error
      attempts.failures.push(error)
      attempts.filesThatDidNotOpen.add(filesKey(description))
      if (canTryAgain && description === next && current) throw error
      if (self.name === filesKey(description))
        await setPairThatNeverOpenedAside(description, error.message).catch(recordFailure)
      continue
    }
    const outcome = next && description === current ? 'older-data' : 'from-storage'
    for (const failure of attempts.failures) reportFailure(failure, outcome)
    return finishStoredOpening(description)
  }
  return null
}

async function finishStoredOpening(description: PairDescription): Promise<'memory' | 'stored'> {
  try {
    await keepOpenedPair(description)
    reportOpened(description, false)
  } catch (error) {
    reportFailure(storageFailure(error), 'from-storage')
    reportOpened(description, false)
    return 'memory'
  }
  return 'stored'
}

async function downloadPair(
  description: PairDescription,
  showProgress: ShowProgress,
  stored?: { api: VerifiedFile | null; database: VerifiedFile | null },
): Promise<VerifiedPair> {
  const storedApi = stored?.api
  const storedDatabase = stored?.database
  const totalBytes =
    (storedApi ? 0 : description.api.bytes) + (storedDatabase ? 0 : description.database.bytes)
  let receivedBytes = 0
  const countReceivedBytes = (byteCount: number): void => {
    receivedBytes += byteCount
    showProgress({
      receivedBytes,
      totalBytes,
      ...(stored ? {} : { isInMemory: true as const }),
    })
  }
  if (totalBytes > 0) countReceivedBytes(0)
  const cache = shouldReload ? 'reload' : stored ? 'storage' : 'memory'
  return {
    description,
    api: storedApi ?? (await downloadPublishedFile(description.api, countReceivedBytes, cache)),
    database:
      storedDatabase ??
      (await downloadPublishedFile(description.database, countReceivedBytes, cache)),
  }
}

const showDownload: ShowProgress = (progress) => tellPage({ kind: 'downloading', ...progress })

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
    !attempts.readFailuresByFiles.has(files) && !attempts.filesNotAsDescribed.has(files)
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
    throw attempts.readFailuresByFiles.get(files) ?? new CopyError('would-not-open', refusal)
  }
  if (areFilesUsable && hasFilesOf(pairs, description)) {
    await renameStoredPair(description)
    return
  }
  await requireRoomFor(description)
  const readFailed = (error: unknown): null => {
    const failure = storageFailure(error)
    if (attempts.readFailuresByFiles.get(files)?.problem !== failure.problem) {
      attempts.readFailuresByFiles.set(files, failure)
      if (hasOpenCopy) reportFailure(failure, 'older-data')
      else attempts.failures.push(failure)
    }
    return null
  }
  return downloadPair(description, showProgress, {
    api: await readStoredFile(description.api).catch(readFailed),
    database: await readStoredFile(description.database).catch(readFailed),
  })
}

interface PreparedPair {
  pair: VerifiedPair
  isInMemory: boolean
}

async function preparePublishedPair(
  attempts: OpeningAttempts,
  hasOpenCopy: boolean,
  showProgress: ShowProgress,
): Promise<PreparedPair | undefined> {
  const description = await publishedDescription()
  let downloaded: VerifiedPair | undefined
  try {
    downloaded = await downloadUpdate(attempts, description, hasOpenCopy, showProgress)
    if (!downloaded) return
    await storeNextPair(
      downloaded,
      attempts.readFailuresByFiles.get(filesKey(description))?.message,
    )
    if (hasOpenCopy) return
    const stored = await readStoredPair(description)
    if (stored) return { pair: stored, isInMemory: false }
    throw new StorageError('storage-failed', 'The stored files were gone or damaged')
  } catch (error) {
    if (hasOpenCopy) throw error
    const failure = storageFailure(error)
    if (!downloaded && !(failure instanceof StorageError)) throw failure
    reportFailure(failure, 'from-memory')
    return {
      pair: downloaded ?? (await downloadPair(description, showProgress)),
      isInMemory: true,
    }
  }
}

async function shareDownload(
  attempts: OpeningAttempts,
  hasOpenCopy: boolean,
): Promise<PreparedPair | undefined> {
  if (!globalThis.BroadcastChannel)
    throw new StorageError('storage-refused', 'BroadcastChannel unavailable')
  const channel = new BroadcastChannel(DOWNLOAD_LOCK)
  const waiting = new AbortController()
  let timeout: ReturnType<typeof setTimeout> | undefined
  const limitWait = (): void => {
    clearTimeout(timeout)
    timeout = setTimeout(() => waiting.abort(), STALLED_DOWNLOAD_LIMIT_MS)
  }
  channel.onmessage = ({ data }: MessageEvent<DownloadProgress>) => {
    limitWait()
    if (!hasOpenCopy) showDownload(data)
  }
  const prepare = (): Promise<PreparedPair | undefined> => {
    channel.onmessage = null
    clearTimeout(timeout)
    if (!hasOpenCopy) tellPage({ kind: 'checking' })
    return preparePublishedPair(attempts, hasOpenCopy, (progress) => {
      if (!hasOpenCopy) showDownload(progress)
      channel.postMessage(progress)
    })
  }
  limitWait()
  try {
    return await navigator.locks.request(DOWNLOAD_LOCK, { signal: waiting.signal }, prepare)
  } catch (error) {
    if (!waiting.signal.aborted) throw error
    const failure = new StorageError('storage-failed', `Timed out waiting for ${DOWNLOAD_LOCK}`)
    if (hasOpenCopy) reportFailure(failure, 'older-data')
    else attempts.failures.push(failure)
    return await prepare()
  } finally {
    clearTimeout(timeout)
    channel.close()
  }
}

async function openCopy(): Promise<void> {
  const attempts: OpeningAttempts = {
    filesThatDidNotOpen: new Set(),
    readFailuresByFiles: new Map(),
    filesNotAsDescribed: new Set(),
    failures: [],
  }
  let hasOpenCopy = false
  let prepared: PreparedPair | undefined
  try {
    if (self.name === 'click') await forgetRefusedDownloads()
    const opened = await openStoredPair(attempts)
    if (opened === 'memory') return
    hasOpenCopy = opened === 'stored'
    prepared = await shareDownload(attempts, hasOpenCopy)
    if (hasOpenCopy) return
    if (!prepared) {
      if (await openStoredPair(attempts)) return
      throw (
        attempts.failedOpening ?? new StorageError('storage-failed', 'The stored files were gone')
      )
    }
  } catch (error) {
    const failure = storageFailure(error)
    if (hasOpenCopy) return reportFailure(failure, 'older-data')
    if (attempts.failedOpening) throw attempts.failedOpening
    if (!(failure instanceof StorageError)) throw failure
    reportFailure(failure, 'from-memory')
    prepared = {
      pair: await downloadPair(await publishedDescription(), showDownload),
      isInMemory: true,
    }
  }
  for (const failure of attempts.failures)
    reportFailure(failure, prepared.isInMemory ? 'from-memory' : 'from-storage')
  return openPreparedPair(prepared)
}

function openPreparedPair({ pair, isInMemory }: PreparedPair): Promise<void> {
  const { description } = pair
  return openPair(pair).then(async () => {
    if (isInMemory) reportOpened(description, true)
    else await finishStoredOpening(description)
  })
}

openCopy().catch((error: unknown) =>
  tellPage({
    kind: 'not-opened',
    problem: error instanceof CopyError ? error.problem : 'would-not-open',
    detail: errorText(error),
    ...(error instanceof CopyError && error.failedFiles ? { failedFiles: error.failedFiles } : {}),
  }),
)
