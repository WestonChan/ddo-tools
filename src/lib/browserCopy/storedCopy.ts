import { isRecord } from '../isRecord'
import { CopyError, errorText } from './copyProblems'
import { readPairDescription, type PairDescription, type PublishedFile } from './pairDescription'
import { publishedAddress } from './publishedPair'
import { verifiedFile, type VerifiedFile, type VerifiedPair } from './verifiedFile'

const CACHE_NAME = 'browser-copy'
const STORED_FILES_LOCK = 'browser-copy-stored-files'
const RECORDS_ADDRESS = publishedAddress('stored-pairs.json')
const TRIAL_ADDRESS = publishedAddress('storage-trial')

interface UnopenablePair {
  files: string
  detail: string
}

interface StoredPairs {
  current: PairDescription | null
  next: PairDescription | null
  unopenable: UnopenablePair[]
}

export async function readStoredPairs(): Promise<StoredPairs> {
  return withStoredFiles('shared', readRecords)
}

export async function readStoredFile(published: PublishedFile): Promise<VerifiedFile | null> {
  return withStoredFiles('shared', async (cache) => {
    const stored = await cache.match(publishedAddress(published.file))
    const contents = await stored?.arrayBuffer().catch(() => null)
    return contents ? verifiedFile(published, new Uint8Array(contents)) : null
  })
}

export async function requireWritableStorage(): Promise<void> {
  await withStoredFiles('exclusive', async (cache) => {
    await cache.put(TRIAL_ADDRESS, new Response('A browser that stores this stores the copy'))
    await cache.delete(TRIAL_ADDRESS)
  })
}

export async function storeNextPair({ description, api, database }: VerifiedPair): Promise<void> {
  await withStoredFiles('exclusive', async (cache) => {
    await cache.put(publishedAddress(description.api.file), new Response(api))
    await cache.put(publishedAddress(description.database.file), new Response(database))
    await writeRecords(cache, { ...(await readRecords(cache)), next: description })
  })
}

export async function renameStoredPair(description: PairDescription): Promise<void> {
  await changeStoredPairs((pairs) =>
    hasFilesOf(pairs, description) ? { ...pairs, next: description } : pairs,
  )
}

export async function keepOpenedPair(opened: PairDescription): Promise<void> {
  await changeStoredPairs((pairs) =>
    pairs.next && isSameVersion(pairs.next, opened)
      ? { ...pairs, current: opened, next: null }
      : pairs,
  )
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
      : {
          ...pairsWithout(pairs, failed),
          unopenable: [...pairs.unopenable, { files: filesKey(failed), detail }],
        },
  )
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

export function unopenableDetail(
  { unopenable }: StoredPairs,
  description: PairDescription,
): string | null {
  return unopenable.find(({ files }) => files === filesKey(description))?.detail ?? null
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
  await withStoredFiles('exclusive', async (cache) =>
    writeRecords(cache, changed(await readRecords(cache))),
  )
}

async function withStoredFiles<Result>(
  mode: LockMode,
  work: (cache: Cache) => Promise<Result>,
): Promise<Result> {
  return navigator.locks.request(STORED_FILES_LOCK, { mode }, async () => {
    try {
      return await work(await caches.open(CACHE_NAME))
    } catch (error) {
      throw new CopyError('storage-refused', errorText(error), { cause: error })
    }
  })
}

async function readRecords(cache: Cache): Promise<StoredPairs> {
  const stored = await cache.match(RECORDS_ADDRESS)
  const records: unknown = await stored?.json().catch(() => null)
  if (!isRecord(records)) return { current: null, next: null, unopenable: [] }
  return {
    current: readPairDescription(records.current).description,
    next: readPairDescription(records.next).description,
    unopenable: Array.isArray(records.unopenable)
      ? records.unopenable.filter(isUnopenablePair)
      : [],
  }
}

function isUnopenablePair(candidate: unknown): candidate is UnopenablePair {
  return (
    isRecord(candidate) &&
    typeof candidate.files === 'string' &&
    typeof candidate.detail === 'string'
  )
}

async function writeRecords(cache: Cache, pairs: StoredPairs): Promise<void> {
  await cache.put(RECORDS_ADDRESS, new Response(JSON.stringify(pairs)))
  const namedAddresses = [pairs.current, pairs.next].flatMap((pair) =>
    pair ? [publishedAddress(pair.api.file), publishedAddress(pair.database.file)] : [],
  )
  for (const request of await cache.keys()) {
    if (![RECORDS_ADDRESS, ...namedAddresses].includes(request.url)) await cache.delete(request)
  }
}
