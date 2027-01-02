import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { capturedRejection } from '../../test/capturedAnswer'
import { browserCopyDescription as latest } from '../../test/browserCopyDescription'
import published from './fixtures/earlierPair.json'
import type { CopyProblem } from './copyProblems'
import { downloadPublishedFile, fetchPublishedDescription } from './publishedPair'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

type SendBytes = (byteCount: number) => void

function answerSlowly(): SendBytes {
  let sendBytes: SendBytes = () => {}
  vi.spyOn(globalThis, 'fetch').mockImplementation((_address, init) => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        sendBytes = (byteCount) => controller.enqueue(new Uint8Array(byteCount))
        init?.signal?.addEventListener('abort', () => controller.error(init.signal?.reason))
      },
    })
    return Promise.resolve(new Response(body))
  })
  return (byteCount) => sendBytes(byteCount)
}

function problemOf(download: Promise<unknown>): Promise<CopyProblem | 'none'> {
  return download.then(
    () => 'none',
    (error: { problem: CopyProblem }) => error.problem,
  )
}

it.each([
  ['memory', 'force-cache'],
  ['storage', 'no-store'],
  ['reload', 'reload'],
] as const)('fetches files for %s with %s', async (destination, cache) => {
  const request = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(capturedRejection('src/lib/api/fixtures/missing-item.json'))
  await problemOf(downloadPublishedFile(latest.api, vi.fn(), destination))
  expect(request).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ cache }))
})

it('bypasses the cache for the description and files on retry', async () => {
  const request = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(latest))
    .mockResolvedValueOnce(capturedRejection('src/lib/api/fixtures/missing-item.json'))
  await fetchPublishedDescription('reload')
  await problemOf(downloadPublishedFile(latest.api, vi.fn(), 'reload'))
  expect(request.mock.calls.map(([, options]) => options?.cache)).toEqual(['reload', 'reload'])
})

describe('downloadPublishedFile', () => {
  it('gives up after 20 seconds without a byte, however long the bytes before took', async () => {
    const sendBytes = answerSlowly()
    let settledProblem: CopyProblem | 'none' | null = null
    const countReceivedBytes = vi.fn()
    const problem = problemOf(downloadPublishedFile(latest.api, countReceivedBytes))
    void problem.then((settled) => {
      settledProblem = settled
    })
    for (let arrival = 0; arrival < 5; arrival++) {
      await vi.advanceTimersByTimeAsync(19_000)
      sendBytes(100)
    }
    await vi.advanceTimersByTimeAsync(19_000)
    expect(countReceivedBytes.mock.calls).toEqual(Array(5).fill([100]))
    expect(settledProblem).toBeNull()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(await problem).toBe('download-stopped')
  })

  it('gives up on a file the host fails to send', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('down', { status: 503 }))
    expect(await problemOf(downloadPublishedFile(latest.api, () => {}))).toBe('download-stopped')
  })
})

describe('fetchPublishedDescription', () => {
  it('selects an earlier pair from the published file', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(published))
    expect(await fetchPublishedDescription()).toEqual(published.earlier_pairs[0])
  })

  it('asks the host whether its description is still current', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(latest))
    expect(await fetchPublishedDescription()).toEqual(latest)
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'https://westonchan.github.io/ddo-data/browser-api/latest.json',
      expect.objectContaining({ cache: 'no-cache' }),
    )
  })

  it.each<{ name: string; answer: () => Promise<Response>; problem: CopyProblem }>([
    {
      name: 'the host cannot be reached',
      answer: () => Promise.reject(new TypeError('Failed to fetch')),
      problem: 'copy-unreachable',
    },
    {
      name: 'the host fails',
      answer: () => Promise.resolve(new Response('down', { status: 503 })),
      problem: 'copy-unreachable',
    },
    {
      name: 'the host answers with a page',
      answer: () => Promise.resolve(new Response('<!doctype html>')),
      problem: 'malformed-description',
    },
  ])('says so when $name', async ({ answer, problem }) => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(answer)
    expect(await problemOf(fetchPublishedDescription())).toBe(problem)
  })

  it('gives up after 20 seconds without an answer', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_address, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
        }),
    )
    const problem = problemOf(fetchPublishedDescription())
    await vi.advanceTimersByTimeAsync(20_000)
    expect(await problem).toBe('copy-unreachable')
  })
})
