import { isRecord } from '../isRecord'
import { CopyError, errorText } from './copyProblems'
import { readPairDescription, type PairDescription, type PublishedFile } from './pairDescription'
import { publishedAddress } from './publishedPair'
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
    const stored = await cache.match(publishedAddress(published.file))
    return stored ? verifiedFile(published, new Uint8Array(await stored.arrayBuffer())) : null
  })
}

export async function requireRoomFor({ api, database }: PairDescription): Promise<void> {
  await withStoredFiles('exclusive', async (cache) => {
    await deleteUnnamedFiles(cache, await readRecords(cache))
    const neededBytes = api.bytes + database.bytes + RECORDS_ROOM_BYTES
    await cache.put(TRIAL_ADDRESS, new Response(incompressibleBytes(neededBytes)))
    await cache.delete(TRIAL_ADDRESS)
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
    await cache.put(publishedAddress(description.api.file), new Response(api))
    await cache.put(publishedAddress(description.database.file), new Response(database))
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

async function withStoredFiles<Result>(
  mode: LockMode,
  work: (cache: Cache) => Promise<Result>,
): Promise<Result> {
  try {
    if (!navigator.locks || !globalThis.caches)
      throw new StorageError('storage-refused', 'Cache Storage or Web Locks unavailable')
    return await navigator.locks.request(STORED_FILES_LOCK, { mode }, async () =>
      work(await caches.open(CACHE_NAME)),
    )
  } catch (error) {
    throw storageFailure(error)
  }
}

export class StorageError extends CopyError {}

export function storageFailure(error: unknown): CopyError {
  if (error instanceof CopyError) return error
  const name = error instanceof Error ? error.name : ''
  const problem =
    name === 'QuotaExceededError'
      ? 'no-room'
      : name === 'SecurityError' || name === 'NotAllowedError'
        ? 'storage-refused'
        : 'would-not-open'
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
  const stored = await cache.match(RECORDS_ADDRESS)
  const records: unknown = await stored?.json().catch(() => null)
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
  await cache.put(RECORDS_ADDRESS, new Response(JSON.stringify(records)))
}

async function writeRecords(cache: Cache, pairs: StoredPairs): Promise<void> {
  await saveRecords(cache, pairs)
  await deleteUnnamedFiles(cache, pairs)
}

async function deleteUnnamedFiles(cache: Cache, pairs: StoredPairs): Promise<void> {
  const namedAddresses = [pairs.current, pairs.next].flatMap((pair) =>
    pair ? [publishedAddress(pair.api.file), publishedAddress(pair.database.file)] : [],
  )
  for (const request of await cache.keys()) {
    if (![RECORDS_ADDRESS, ...namedAddresses].includes(request.url)) await cache.delete(request)
  }
}
