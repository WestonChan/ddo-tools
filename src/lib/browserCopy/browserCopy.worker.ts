import type { DownloadProgress, MessageFromCopy, QuestionForCopy } from './copyMessages'
import { CopyError, errorText } from './copyProblems'
import { openedApi, type GameDataApi } from './openedApi'
import type { PairDescription } from './pairDescription'
import { downloadPublishedFile, fetchPublishedDescription } from './publishedPair'
import {
  dropStoredPair,
  filesKey,
  hasFilesOf,
  isSameVersion,
  keepOpenedPair,
  readStoredFile,
  readStoredPairs,
  renameStoredPair,
  requireWritableStorage,
  setPairThatNeverOpenedAside,
  storeNextPair,
  unopenableDetail,
} from './storedCopy'
import type { VerifiedPair } from './verifiedFile'

const DOWNLOAD_LOCK = 'browser-copy-download'

type ShowProgress = (progress: DownloadProgress) => void
type FailuresByFiles = Map<string, string>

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

async function openStoredPair(openingFailures: FailuresByFiles): Promise<boolean> {
  const { next, current } = await readStoredPairs()
  for (const description of [next, current]) {
    if (!description || openingFailures.has(filesKey(description))) continue
    const pair = await readStoredPair(description)
    if (!pair) {
      await dropStoredPair(description)
      continue
    }
    tellPage({ kind: 'opening' })
    try {
      answerQuestionsWith(await openedApi(pair))
    } catch (error) {
      openingFailures.set(filesKey(description), errorText(error))
      await setPairThatNeverOpenedAside(description, errorText(error))
      continue
    }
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
  const storedApi = await readStoredFile(description.api)
  const storedDatabase = await readStoredFile(description.database)
  const totalBytes =
    (storedApi ? 0 : description.api.bytes) + (storedDatabase ? 0 : description.database.bytes)
  let receivedBytes = 0
  const countReceivedBytes = (byteCount: number): void => {
    receivedBytes += byteCount
    showProgress({ receivedBytes, totalBytes })
    progressInOtherTabs.postMessage({ receivedBytes, totalBytes })
  }
  countReceivedBytes(0)
  return {
    description,
    api: storedApi ?? (await downloadPublishedFile(description.api, countReceivedBytes)),
    database:
      storedDatabase ?? (await downloadPublishedFile(description.database, countReceivedBytes)),
  }
}

async function storeDescribedPair(showProgress: ShowProgress): Promise<void> {
  const description = await fetchPublishedDescription()
  const pairs = await readStoredPairs()
  if ([pairs.current, pairs.next].some((stored) => stored && isSameVersion(stored, description)))
    return
  const unopenable = unopenableDetail(pairs, description)
  if (unopenable !== null) throw new CopyError('would-not-open', unopenable)
  if (hasFilesOf(pairs, description)) await renameStoredPair(description)
  else await storeNextPair(await downloadPair(description, showProgress))
}

async function storePublishedPair(showProgress: ShowProgress): Promise<void> {
  progressInOtherTabs.onmessage = ({ data }: MessageEvent<DownloadProgress>) => showProgress(data)
  await navigator.locks.request(DOWNLOAD_LOCK, async () => {
    progressInOtherTabs.onmessage = null
    try {
      await storeDescribedPair(showProgress)
    } catch (error) {
      if (!(error instanceof CopyError && error.problem === 'file-missing')) throw error
      await storeDescribedPair(showProgress)
    }
  })
}

async function openCopy(): Promise<void> {
  const openingFailures: FailuresByFiles = new Map()
  if (await openStoredPair(openingFailures)) {
    await storePublishedPair(() => {}).catch(() => undefined)
    return
  }
  try {
    await requireWritableStorage()
    await storePublishedPair((progress) => tellPage({ kind: 'downloading', ...progress }))
    if (await openStoredPair(openingFailures)) return
  } catch (error) {
    if (openingFailures.size === 0) throw error
  }
  const lastFailure = [...openingFailures.values()].at(-1)
  throw new CopyError('would-not-open', lastFailure ?? 'The stored files were gone')
}

openCopy().catch((error: unknown) =>
  tellPage({
    kind: 'not-opened',
    problem: error instanceof CopyError ? error.problem : 'would-not-open',
    detail: errorText(error),
  }),
)
