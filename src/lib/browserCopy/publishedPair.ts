import { CopyError, errorText, type CopyProblem } from './copyProblems'
import {
  readPublishedDescription,
  type PairDescription,
  type PublishedFile,
} from './pairDescription'
import { PUBLISHED_COPY_ADDRESS } from './readableCopy'
import { verifiedFile, type VerifiedFile } from './verifiedFile'

export const STALLED_DOWNLOAD_LIMIT_MS = 20_000

export function publishedAddress(file: string): string {
  return PUBLISHED_COPY_ADDRESS + file
}

export async function fetchPublishedDescription(
  cache: 'no-cache' | 'reload' = 'no-cache',
): Promise<PairDescription> {
  const answer = await untilStalled('copy-unreachable', async (signal) => {
    const response = await fetch(publishedAddress('latest.json'), { cache, signal })
    if (!response.ok) throw new Error(`latest.json answered ${response.status}`)
    return response.text()
  })
  const { description, refusal } = readPublishedDescription(parsedJson(answer))
  if (description) return description
  throw new CopyError(refusal, `The published description was ${answer.slice(0, 200)}`)
}

function parsedJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export async function downloadPublishedFile(
  published: PublishedFile,
  countReceivedBytes: (byteCount: number) => void,
  destination: 'storage' | 'memory' | 'reload' = 'storage',
): Promise<VerifiedFile> {
  const cache =
    destination === 'storage' ? 'no-store' : destination === 'memory' ? 'force-cache' : 'reload'
  const contents = await untilStalled('download-stopped', async (signal, noteArrival) => {
    const response = await fetch(publishedAddress(published.file), { cache, signal })
    if (response.status === 404) throw new CopyError('file-missing', `${published.file} is gone`)
    if (!response.ok || !response.body) {
      throw new Error(`${published.file} answered ${response.status}`)
    }
    const received = new Uint8Array(published.bytes)
    const reader = response.body.getReader()
    let receivedByteCount = 0
    for (;;) {
      const { done: isComplete, value: chunk } = await reader.read()
      if (isComplete) break
      noteArrival()
      if (receivedByteCount + chunk.length > published.bytes) {
        await reader.cancel()
        throw new CopyError('download-damaged', `${published.file} is longer than described`)
      }
      received.set(chunk, receivedByteCount)
      receivedByteCount += chunk.length
      countReceivedBytes(chunk.length)
    }
    if (receivedByteCount < published.bytes) {
      throw new Error(`${published.file} ended at ${receivedByteCount} of ${published.bytes} bytes`)
    }
    return received
  })
  const verified = await verifiedFile(published, contents)
  if (verified) return verified
  throw new CopyError('download-damaged', `${published.file} has another SHA-256 than described`)
}

async function untilStalled<Received>(
  problemWhenInterrupted: CopyProblem,
  receive: (signal: AbortSignal, noteArrival: () => void) => Promise<Received>,
): Promise<Received> {
  const abortController = new AbortController()
  const abortStalled = (): void => abortController.abort()
  let stallTimer = setTimeout(abortStalled, STALLED_DOWNLOAD_LIMIT_MS)
  const noteArrival = (): void => {
    clearTimeout(stallTimer)
    stallTimer = setTimeout(abortStalled, STALLED_DOWNLOAD_LIMIT_MS)
  }
  try {
    return await receive(abortController.signal, noteArrival)
  } catch (error) {
    throw error instanceof CopyError
      ? error
      : new CopyError(problemWhenInterrupted, errorText(error), { cause: error })
  } finally {
    clearTimeout(stallTimer)
  }
}
