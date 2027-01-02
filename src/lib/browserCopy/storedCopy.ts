import { isRecord } from '../isRecord'
import { CopyError, errorText } from './copyProblems'
import { readPairDescription, type PairDescription, type PublishedFile } from './pairDescription'
import { publishedAddress, STALLED_DOWNLOAD_LIMIT_MS } from './publishedPair'
import { verifiedFile, type VerifiedFile, type VerifiedPair } from './verifiedFile'

const CACHE_NAME = 'browser-copy'
const STORED_FILES_LOCK = 'browser-copy-stored-files'
const RECORDS_ADDRESS = publishedAddress('stored-pairs.json')
const TRIAL_ADDRESS = publishedAddress('storage-trial')
const RECORDS_ROOM_BYTES = 20_000
const RANDOM_BYTES_PER_CALL_LIMIT = 65_536

interface RefusedDownload {
  files: string
  detail: string
}

interface StoredPairs {
  current: PairDescription | null
  next: PairDescription | null
  refusedDownloads: RefusedDownload[]
}

export async function readStoredPairs(): Promise<StoredPairs> {
  return withStoredFiles('shared', readRecords)
}

export async function readStoredFile(published: PublishedFile): Promise<VerifiedFile | null> {
  return withStoredFiles('shared', async (cache) => {
    const stored = await waitForStorage('Cache.match', () =>
      cache.match(publishedAddress(published.file)),
    )
    if (!stored) return null
    const bytes = await waitForStorage('Response.arrayBuffer', () => stored.arrayBuffer())
    return waitForStorage('stored file verification', () =>
      verifiedFile(published, new Uint8Array(bytes)),
    )
  })
}

export async function requireRoomFor({ api, database }: PairDescription): Promise<void> {
  await withStoredFiles('exclusive', async (cache) => {
    await deleteUnnamedFiles(cache, await readRecords(cache))
    const neededBytes = api.bytes + database.bytes + RECORDS_ROOM_BYTES
    await waitForStorage('Cache.put', () =>
      cache.put(TRIAL_ADDRESS, new Response(incompressibleBytes(neededBytes))),
    )
    await waitForStorage('Cache.delete', () => cache.delete(TRIAL_ADDRESS))
  })
}

function incompressibleBytes(byteCount: number): Blob {
  const randomBytes = crypto.getRandomValues(new Uint8Array(RANDOM_BYTES_PER_CALL_LIMIT))
  const repeatCount = Math.ceil(byteCount / randomBytes.length)
  return new Blob(Array.from({ length: repeatCount }, () => randomBytes)).slice(0, byteCount)
}

export async function storeNextPair(
  { description, api, database }: VerifiedPair,
  replacedReadFailure: string | undefined,
): Promise<void> {
  await withStoredFiles('exclusive', async (cache) => {
    await waitForStorage('Cache.put', () =>
      cache.put(publishedAddress(description.api.file), new Response(api)),
    )
    await waitForStorage('Cache.put', () =>
      cache.put(publishedAddress(description.database.file), new Response(database)),
    )
    const pairs = { ...(await readRecords(cache)), next: description }
    await writeRecords(
      cache,
      replacedReadFailure === undefined
        ? pairs
        : withRefusedDownload(pairs, description, replacedReadFailure),
    )
  })
}

export async function renameStoredPair(description: PairDescription): Promise<void> {
  await changeStoredPairs((pairs) =>
    hasFilesOf(pairs, description) ? { ...pairs, next: description } : pairs,
  )
}

export async function keepOpenedPair(opened: PairDescription): Promise<void> {
  await changeStoredPairs((pairs) => {
    const isNext = pairs.next && isSameVersion(pairs.next, opened)
    const refusedDownloads = pairs.refusedDownloads.filter(
      ({ files }) => files !== filesKey(opened),
    )
    if (!isNext && refusedDownloads.length === pairs.refusedDownloads.length) return pairs
    return { ...pairs, ...(isNext ? { current: opened, next: null } : {}), refusedDownloads }
  })
}

export async function dropStoredPair(dropped: PairDescription): Promise<void> {
  await changeStoredPairs((pairs) => pairsWithout(pairs, dropped))
}

export async function setPairThatNeverOpenedAside(
  failed: PairDescription,
  detail: string,
): Promise<void> {
  await changeStoredPairs((pairs) =>
    pairs.current && filesKey(pairs.current) === filesKey(failed)
      ? pairs
      : withRefusedDownload(pairsWithout(pairs, failed), failed, detail),
  )
}

function withRefusedDownload(
  pairs: StoredPairs,
  description: PairDescription,
  detail: string,
): StoredPairs {
  if (downloadRefusal(pairs, description) !== null) return pairs
  const refusedDownload = { files: filesKey(description), detail }
  return { ...pairs, refusedDownloads: [...pairs.refusedDownloads, refusedDownload] }
}

export function isSameVersion(one: PairDescription, other: PairDescription): boolean {
  return (
    filesKey(one) === filesKey(other) &&
    one.api_commit === other.api_commit &&
    one.dataset.built_at === other.dataset.built_at
  )
}

export function hasFilesOf({ current, next }: StoredPairs, description: PairDescription): boolean {
  return [current, next].some((stored) => stored && filesKey(stored) === filesKey(description))
}

export function downloadRefusal(
  { refusedDownloads }: StoredPairs,
  description: PairDescription,
): string | null {
  return refusedDownloads.find(({ files }) => files === filesKey(description))?.detail ?? null
}

export function filesKey({ api, database }: PairDescription): string {
  return `${api.sha256} ${database.sha256}`
}

function pairsWithout(pairs: StoredPairs, dropped: PairDescription): StoredPairs {
  const keptPair = (stored: PairDescription | null): PairDescription | null =>
    stored && filesKey(stored) !== filesKey(dropped) ? stored : null
  return { ...pairs, current: keptPair(pairs.current), next: keptPair(pairs.next) }
}

async function changeStoredPairs(changed: (pairs: StoredPairs) => StoredPairs): Promise<void> {
  await withStoredFiles('exclusive', async (cache) => {
    const previous = await readRecords(cache)
    const next = changed(previous)
    if (next !== previous) await writeRecords(cache, next)
  })
}

export class StorageError extends CopyError {}

export class StorageTimeout extends StorageError {
  readonly operation: string

  constructor(operation: string) {
    super('storage-failed', `Timed out waiting for ${operation}`)
    this.operation = operation
  }
}

let reportProgress: (() => void) | undefined

export function onStorageProgress(report: () => void): void {
  reportProgress = report
}

function waitForStorage<Result>(
  operation: string,
  start: (signal: AbortSignal, finish: () => void, renew: () => void) => Promise<Result>,
): Promise<Result> {
  const waiting = new AbortController()
  let timeout: ReturnType<typeof setTimeout>
  const finish = (): void => clearTimeout(timeout)
  return new Promise<Result>((resolve, reject) => {
    const renew = (): void => {
      reportProgress?.()
      finish()
      timeout = setTimeout(() => {
        const failure = new StorageTimeout(operation)
        reject(failure)
        waiting.abort(failure)
      }, STALLED_DOWNLOAD_LIMIT_MS)
    }
    renew()
    start(waiting.signal, finish, renew).then(resolve, reject)
  }).finally(() => {
    finish()
    reportProgress?.()
  })
}

export function withStorageLock<Result>(
  name: string,
  mode: LockMode,
  work: () => Promise<Result>,
  whileWaiting?: (renew: () => void) => void,
): Promise<Result> {
  return waitForStorage(name, (signal, finish, renew) => {
    whileWaiting?.(renew)
    return new Promise<Result>((resolve, reject) => {
      navigator.locks
        .request(name, { mode, signal }, () => {
          if (signal.aborted) throw signal.reason
          finish()
          const result = work()
          resolve(result)
          return result
        })
        .catch(reject)
    })
  })
}

let blockedLock: StorageTimeout | undefined

async function withStoredFiles<Result>(
  mode: LockMode,
  work: (cache: Cache) => Promise<Result>,
): Promise<Result> {
  const workInCache = async (): Promise<Result> => {
    try {
      return await work(await waitForStorage('CacheStorage.open', () => caches.open(CACHE_NAME)))
    } catch (error) {
      throw storageFailure(error)
    }
  }
  if (blockedLock) {
    if (mode === 'shared') return workInCache()
    throw blockedLock
  }
  try {
    if (!navigator.locks || !globalThis.caches)
      throw new StorageError('storage-refused', 'Cache Storage or Web Locks unavailable')
    return await withStorageLock(STORED_FILES_LOCK, mode, workInCache)
  } catch (error) {
    if (error instanceof StorageTimeout && error.operation === STORED_FILES_LOCK) {
      blockedLock = error
      if (mode === 'shared') return workInCache()
    }
    throw storageFailure(error)
  }
}

export function storageFailure(error: unknown): CopyError {
  if (error instanceof CopyError) return error
  const name = error instanceof Error ? error.name : ''
  const problem =
    name === 'QuotaExceededError'
      ? 'no-room'
      : name === 'SecurityError' || name === 'NotAllowedError'
        ? 'storage-refused'
        : 'storage-failed'
  return new StorageError(problem, errorText(error), { cause: error })
}

export async function forgetRefusedDownloads(): Promise<void> {
  await withStoredFiles('exclusive', async (cache) => {
    const records = await storedRecords(cache)
    if (records && Array.isArray(records.refusedDownloads) && records.refusedDownloads.length) {
      await saveRecords(cache, { ...records, refusedDownloads: [] })
    }
  })
}

async function storedRecords(cache: Cache): Promise<Record<string, unknown> | null> {
  const stored = await waitForStorage('Cache.match', () => cache.match(RECORDS_ADDRESS))
  if (!stored) return null
  const records: unknown = await waitForStorage('Response.json', () =>
    stored.json().catch(() => null),
  )
  return isRecord(records) ? records : null
}

async function readRecords(cache: Cache): Promise<StoredPairs> {
  const records = await storedRecords(cache)
  if (!records) return { current: null, next: null, refusedDownloads: [] }
  return {
    current: readPairDescription(records.current).description,
    next: readPairDescription(records.next).description,
    refusedDownloads: Array.isArray(records.refusedDownloads)
      ? records.refusedDownloads.filter(isRefusedDownload)
      : [],
  }
}

function isRefusedDownload(candidate: unknown): candidate is RefusedDownload {
  return (
    isRecord(candidate) &&
    typeof candidate.files === 'string' &&
    typeof candidate.detail === 'string'
  )
}

async function saveRecords(
  cache: Cache,
  records: StoredPairs | Record<string, unknown>,
): Promise<void> {
  await waitForStorage('Cache.put', () =>
    cache.put(RECORDS_ADDRESS, new Response(JSON.stringify(records))),
  )
}

async function writeRecords(cache: Cache, pairs: StoredPairs): Promise<void> {
  await saveRecords(cache, pairs)
  await deleteUnnamedFiles(cache, pairs)
}

async function deleteUnnamedFiles(cache: Cache, pairs: StoredPairs): Promise<void> {
  const namedAddresses = [pairs.current, pairs.next].flatMap((pair) =>
    pair ? [publishedAddress(pair.api.file), publishedAddress(pair.database.file)] : [],
  )
  for (const request of await waitForStorage('Cache.keys', () => cache.keys())) {
    if (![RECORDS_ADDRESS, ...namedAddresses].includes(request.url))
      await waitForStorage('Cache.delete', () => cache.delete(request))
  }
}
