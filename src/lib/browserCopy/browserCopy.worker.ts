import type { DownloadProgress, MessageFromCopy, QuestionForCopy } from './copyMessages'
import { CopyError, errorText } from './copyProblems'
import { openedApi, type GameDataApi } from './openedApi'
import type { PairDescription } from './pairDescription'
import { downloadPublishedFile, fetchPublishedDescription } from './publishedPair'
import {
  downloadRefusal,
  dropStoredPair,
  filesKey,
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
  readFailuresByFiles: Map<string, string>
  filesNotAsDescribed: Set<string>
  lastFailure: string | null
}

const progressInOtherTabs = new BroadcastChannel(DOWNLOAD_LOCK)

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

async function openStoredPair(attempts: OpeningAttempts): Promise<boolean> {
  const { next, current } = await readStoredPairs()
  let failedNext: PairDescription | null = null
  for (const description of [next, current]) {
    if (!description || attempts.filesThatDidNotOpen.has(filesKey(description))) continue
    let pair: VerifiedPair | null
    try {
      pair = await readStoredPair(description)
    } catch (error) {
      attempts.lastFailure = errorText(error)
      attempts.readFailuresByFiles.set(filesKey(description), attempts.lastFailure)
      continue
    }
    if (!pair) {
      attempts.filesNotAsDescribed.add(filesKey(description))
      await dropStoredPair(description).catch(() => undefined)
      continue
    }
    tellPage({ kind: 'opening' })
    try {
      answerQuestionsWith(await openedApi(pair))
    } catch (error) {
      attempts.lastFailure = errorText(error)
      attempts.filesThatDidNotOpen.add(filesKey(description))
      if (isSecondTry)
        await setPairThatNeverOpenedAside(description, attempts.lastFailure).catch(() => undefined)
      else if (description === next) failedNext = description
      continue
    }
    if (failedNext && attempts.lastFailure)
      await setPairThatNeverOpenedAside(failedNext, attempts.lastFailure).catch(() => undefined)
    await keepOpenedPair(description).catch(() => undefined)
    const { api_commit: apiCommit, dataset } = description
    tellPage({ kind: 'opened', version: { apiCommit, builtAt: dataset.built_at } })
    return true
  }
  return false
}

async function downloadPair(
  description: PairDescription,
  showProgress: ShowProgress,
): Promise<VerifiedPair> {
  const storedApi = await readStoredFile(description.api).catch(() => null)
  const storedDatabase = await readStoredFile(description.database).catch(() => null)
  const totalBytes =
    (storedApi ? 0 : description.api.bytes) + (storedDatabase ? 0 : description.database.bytes)
  let receivedBytes = 0
  const countReceivedBytes = (byteCount: number): void => {
    receivedBytes += byteCount
    showProgress({ receivedBytes, totalBytes })
    progressInOtherTabs.postMessage({ receivedBytes, totalBytes })
  }
  if (totalBytes > 0) countReceivedBytes(0)
  const cache = shouldReload ? 'reload' : 'no-store'
  return {
    description,
    api: storedApi ?? (await downloadPublishedFile(description.api, countReceivedBytes, cache)),
    database:
      storedDatabase ??
      (await downloadPublishedFile(description.database, countReceivedBytes, cache)),
  }
}

async function storeDescribedPair(
  attempts: OpeningAttempts,
  showProgress: ShowProgress,
): Promise<void> {
  const description = await fetchPublishedDescription(shouldReload ? 'reload' : 'no-cache')
  const files = filesKey(description)
  const pairs = await readStoredPairs()
  const readFailure = attempts.readFailuresByFiles.get(files) ?? null
  const areFilesUsable = readFailure === null && !attempts.filesNotAsDescribed.has(files)
  const isStored = [pairs.current, pairs.next].some(
    (stored) => stored && isSameVersion(stored, description),
  )
  if (isStored && areFilesUsable) return
  const refusal = attempts.filesNotAsDescribed.has(files)
    ? null
    : downloadRefusal(pairs, description)
  if (refusal !== null) throw new CopyError('would-not-open', refusal)
  if (hasFilesOf(pairs, description) && areFilesUsable) {
    await renameStoredPair(description)
    return
  }
  await requireRoomFor(description)
  await storeNextPair(await downloadPair(description, showProgress), readFailure)
}

async function storePublishedPair(
  attempts: OpeningAttempts,
  showProgress: ShowProgress,
): Promise<void> {
  progressInOtherTabs.onmessage = ({ data }: MessageEvent<DownloadProgress>) => showProgress(data)
  await navigator.locks.request(DOWNLOAD_LOCK, async () => {
    progressInOtherTabs.onmessage = null
    await storeDescribedPair(attempts, showProgress)
  })
}

async function openCopy(): Promise<void> {
  const attempts: OpeningAttempts = {
    filesThatDidNotOpen: new Set(),
    readFailuresByFiles: new Map(),
    filesNotAsDescribed: new Set(),
    lastFailure: null,
  }
  if (await openStoredPair(attempts)) {
    await storePublishedPair(attempts, () => {}).catch(() => undefined)
    return
  }
  try {
    await storePublishedPair(attempts, (progress) => tellPage({ kind: 'downloading', ...progress }))
    if (await openStoredPair(attempts)) return
  } catch (error) {
    if (attempts.lastFailure === null) throw error
  }
  throw new CopyError('would-not-open', attempts.lastFailure ?? 'The stored files were gone')
}

openCopy().catch((error: unknown) =>
  tellPage({
    kind: 'not-opened',
    problem: error instanceof CopyError ? error.problem : 'would-not-open',
    detail: errorText(error),
  }),
)
