import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AnswerSource } from '../api/answerSource'
import { resetPersistedStateForTests } from '../persistedState'
import { StandInCopyWorker } from '../../test/standInCopyWorker'
import type { CopyProblem } from './copyProblems'
import {
  currentAnswerer,
  reportAnswerer,
  subscribeToAnswerer,
  reportCopyFailure,
  subscribeToCopyFailures,
} from './copyReport'
import { countClosedPages } from './runningMark'
import { startBrowserCopy } from './startBrowserCopy'

vi.mock('./storedCopy', () => ({ forgetRefusedDownloads: vi.fn() }))

const onCopyLost = vi.fn()
const version = { apiCommit: '18e528f', builtAt: '2026-12-25T02:32:35Z' }

let startedWorkers: StandInCopyWorker[]

beforeEach(() => {
  vi.useFakeTimers()
  startedWorkers = []
  vi.stubGlobal(
    'Worker',
    class extends StandInCopyWorker {
      constructor() {
        super()
        startedWorkers.push(this)
      }
    },
  )
  vi.stubGlobal('caches', {})
  vi.stubGlobal('navigator', { locks: {} })
  onCopyLost.mockReset()
})

afterEach(() => {
  reportAnswerer({ kind: 'chosen-api' })
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function start(): Promise<AnswerSource> {
  return startBrowserCopy({ onCopyLost })
}

async function expectCopyProblem(
  source: Promise<AnswerSource>,
  problem: CopyProblem,
  detail: string,
): Promise<void> {
  const reported = vi.fn()
  const stop = subscribeToCopyFailures(reported)
  await source.catch((error) => reportCopyFailure(error, 'message'))
  stop()
  expect(reported).toHaveBeenCalledWith(
    expect.objectContaining({ problem, detail: expect.stringContaining(detail) }),
  )
  expect(currentAnswerer().kind).not.toBe('no-copy')
  expect(startedWorkers.every(({ isTerminated }) => isTerminated)).toBe(true)
  expect(onCopyLost).not.toHaveBeenCalled()
}

it('answers from the copy once it is open, and reports each step on the way', async () => {
  const reported: unknown[] = []
  const unsubscribe = subscribeToAnswerer(() => reported.push(currentAnswerer()))
  const source = start()
  const [worker] = startedWorkers
  const download = { receivedBytes: 3_200_000, totalBytes: 7_200_000 }
  worker.tellPage({ kind: 'downloading', ...download })
  worker.tellPage({ kind: 'opening' })
  worker.tellPage({ kind: 'opened', version })
  const answerFromCopy = await source
  unsubscribe()
  expect(reported).toEqual([
    { kind: 'opening-copy', download },
    { kind: 'opening-copy', download: null },
    { kind: 'copy', version },
  ])
  const answered = answerFromCopy('https://site.example/v1/items', {}, () => true)
  worker.answerLastQuestion({ body: '"the copy"' })
  expect(await (await answered).json()).toBe('the copy')
})

it.each([
  ['Worker', 'Worker'],
  ['WebAssembly', 'WebAssembly'],
  ['DecompressionStream', 'DecompressionStream'],
])('names what is missing in a browser without %s', async (globalName, featureName) => {
  vi.stubGlobal(globalName, undefined)
  await expectCopyProblem(start(), 'unsupported-browser', featureName)
})

it('names what is missing in a browser without hashes', async () => {
  vi.stubGlobal('crypto', {})
  await expectCopyProblem(start(), 'unsupported-browser', 'Web Crypto')
})

it('leaves storage to the worker and reports memory and background failures', async () => {
  vi.stubGlobal('navigator', {})
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.stubGlobal('caches', undefined)
  const reported = vi.fn()
  const stop = subscribeToCopyFailures(reported)
  try {
    const source = start()
    const [worker] = startedWorkers
    worker.tellPage({
      kind: 'copy-failure',
      problem: 'no-room',
      outcome: 'from-memory',
      detail: 'full',
    })
    worker.tellPage({ kind: 'opened', version: { ...version, isInMemory: true } })
    await source
    expect(currentAnswerer()).toEqual({ kind: 'copy', version: { ...version, isInMemory: true } })
    expect(reported).toHaveBeenCalledWith({
      problem: 'no-room',
      outcome: 'from-memory',
      detail: 'full',
    })
  } finally {
    stop()
  }
})

it('reports a failed update while the stored pair keeps answering', async () => {
  const reported = vi.fn()
  const stop = subscribeToCopyFailures(reported)
  try {
    const source = start()
    const [worker] = startedWorkers
    worker.tellPage({ kind: 'opened', version })
    await source
    worker.tellPage({
      kind: 'copy-failure',
      problem: 'download-stopped',
      outcome: 'older-data',
      detail: 'failed /file?q=searchword',
    })
    expect(currentAnswerer()).toEqual({ kind: 'copy', version })
    expect(reported).toHaveBeenCalledWith({
      problem: 'download-stopped',
      outcome: 'older-data',
      detail: 'failed /file',
    })
  } finally {
    stop()
  }
})

it('refuses requests when the worker says why it did not open', async () => {
  const source = start()
  startedWorkers[0].tellPage({
    kind: 'not-opened',
    problem: 'would-not-open',
    detail: 'Cannot open this copy',
  })
  await expectCopyProblem(source, 'would-not-open', 'Cannot open this copy')
})

it('offers a reload when the worker script does not load', async () => {
  const source = start()
  startedWorkers[0].dispatchEvent(new Event('error'))
  await expectCopyProblem(source, 'code-not-loaded', 'worker')
})

it('refuses requests when the worker stops or cannot start', async () => {
  const source = start()
  startedWorkers[0].stop('Script error')
  await expectCopyProblem(source, 'worker-stopped', 'Script error')

  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        throw new DOMException('Not allowed here', 'SecurityError')
      }
    },
  )
  await expectCopyProblem(start(), 'code-not-loaded', 'Not allowed here')
})

it.each<{ name: string; fail: (worker: StandInCopyWorker) => void }>([
  {
    name: 'the copy’s own error',
    fail: (worker) =>
      worker.tellPage({
        kind: 'could-not-answer',
        questionNumber: worker.questions[0].questionNumber,
        detail: 'Error: failed at /v1/items?q=my+search&limit=50 (query)',
      }),
  },
  {
    name: 'a worker that stops',
    fail: (worker) => worker.stop('Uncaught "/v1/items?q=my+search": out of memory'),
  },
  { name: 'an answer that takes too long', fail: () => vi.advanceTimersByTime(60_000) },
])('never puts what a visitor searched for into a report: $name', async ({ fail }) => {
  const source = start()
  startedWorkers[0].tellPage({ kind: 'opened', version })
  const answerFromCopy = await source
  const request = answerFromCopy(
    'https://site.example/v1/items?q=my+search&limit=50',
    {},
    () => true,
  )
  const reported = vi.fn()
  const stop = subscribeToCopyFailures(reported)
  onCopyLost.mockImplementationOnce((error) => reportCopyFailure(error, 'second-try'))
  fail(startedWorkers[0])
  stop()
  await expect(request).rejects.toMatchObject({ name: 'CopyError' })
  expect(reported).toHaveBeenCalledWith(
    expect.objectContaining({ detail: expect.stringContaining('/v1/items') }),
  )
  expect(JSON.stringify(reported.mock.calls)).not.toMatch(/my.search|limit=/)
})

it('never puts a query string of an opening that failed into a report', async () => {
  const source = start()
  startedWorkers[0].tellPage({
    kind: 'not-opened',
    problem: 'would-not-open',
    detail: 'TypeError: https://site.example/copy.js?token=secret did not load',
  })
  await expectCopyProblem(source, 'would-not-open', 'copy.js did not load')
})

it('goes on naming the open copy when the worker tells of another download', async () => {
  const source = start()
  startedWorkers[0].tellPage({ kind: 'opened', version })
  await source
  startedWorkers[0].tellPage({ kind: 'downloading', receivedBytes: 1, totalBytes: 2 })
  expect(currentAnswerer()).toEqual({ kind: 'copy', version })
})

it('waits as long as something arrives, and 30 seconds after the last sign', async () => {
  const source = start()
  let hasSettled = false
  void source.catch(() => {
    hasSettled = true
  })
  for (let receivedBytes = 1; receivedBytes <= 10; receivedBytes++) {
    await vi.advanceTimersByTimeAsync(29_000)
    startedWorkers[0].tellPage({ kind: 'downloading', receivedBytes, totalBytes: 20 })
  }
  await vi.advanceTimersByTimeAsync(29_000)
  expect(hasSettled).toBe(false)
  await vi.advanceTimersByTimeAsync(1_000)
  await expectCopyProblem(source, 'opening-too-slow', '30 seconds')
})

it('refuses requests when an open copy fails, and says that the copy was lost', async () => {
  const source = start()
  startedWorkers[0].tellPage({ kind: 'opened', version })
  const answerFromCopy = await source
  const answered = answerFromCopy('https://site.example/v1/items', {}, () => true)
  expect(onCopyLost).not.toHaveBeenCalled()
  startedWorkers[0].stop('out of memory')
  await expect(answered).rejects.toMatchObject({ problem: 'worker-stopped' })
  expect(onCopyLost).toHaveBeenCalledOnce()
  expect(startedWorkers[0].isTerminated).toBe(true)
  expect(onCopyLost).toHaveBeenCalledWith(
    expect.objectContaining({ problem: 'worker-stopped', message: 'out of memory' }),
  )
})

it('marks the page as soon as the worker starts, before the download', async () => {
  const source = start()
  expect(countClosedPages()).toBe(1)
  startedWorkers[0].tellPage({ kind: 'opened', version })
  await source
})

it.each<{
  name: string
  fail: (worker: StandInCopyWorker, source: Promise<AnswerSource>) => Promise<unknown>
}>([
  {
    name: 'does not open',
    fail: (worker, source) => {
      worker.tellPage({ kind: 'not-opened', problem: 'would-not-open', detail: 'RuntimeError' })
      return expect(source).rejects.toMatchObject({ problem: 'would-not-open' })
    },
  },
  {
    name: 'fails after it opened',
    fail: async (worker, source) => {
      worker.tellPage({ kind: 'opened', version })
      await source
      worker.stop('out of memory')
    },
  },
])('tries the copy again on the visit after one whose copy $name', async ({ fail }) => {
  const source = start()
  const [worker] = startedWorkers
  worker.tellPage({ kind: 'opening' })
  await fail(worker, source)
  expect(worker.isTerminated).toBe(true)
  resetPersistedStateForTests()
  startedWorkers = []
  void start()
  expect(startedWorkers).toHaveLength(1)
})
