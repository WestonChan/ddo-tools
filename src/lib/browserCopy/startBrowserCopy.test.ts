import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AnswerSource } from '../api/answerSource'
import { resetPersistedStateForTests } from '../persistedState'
import { StandInCopyWorker } from '../../test/standInCopyWorker'
import type { CopyProblem } from './copyProblems'
import { currentAnswerer, reportAnswerer, subscribeToAnswerer } from './copyReport'
import { startBrowserCopy } from './startBrowserCopy'

const answerWithoutCopy: AnswerSource = () => Promise.resolve(Response.json('the server'))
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
  reportAnswerer({ kind: 'server', problem: null, detail: null })
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function start(): Promise<AnswerSource> {
  return startBrowserCopy({ answerWithoutCopy, onCopyLost })
}

async function expectServerToAnswer(
  source: Promise<AnswerSource>,
  problem: CopyProblem,
  detail: string,
): Promise<void> {
  expect(await source).toBe(answerWithoutCopy)
  expect(currentAnswerer()).toEqual({
    kind: 'server',
    problem,
    detail: expect.stringContaining(detail),
  })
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
    { kind: 'opening-copy', download: null },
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
  ['BroadcastChannel', 'BroadcastChannel'],
  ['caches', 'Cache Storage'],
])('leaves a browser without %s to the server, by name', async (globalName, featureName) => {
  vi.stubGlobal(globalName, undefined)
  await expectServerToAnswer(start(), 'unsupported-browser', featureName)
})

it('leaves a browser without locks or hashes to the server, by name', async () => {
  vi.stubGlobal('navigator', {})
  vi.stubGlobal('crypto', {})
  await expectServerToAnswer(start(), 'unsupported-browser', 'Web Locks, Web Crypto')
})

it('leaves the answers to the server when the worker says why it did not open', async () => {
  const source = start()
  startedWorkers[0].tellPage({
    kind: 'not-opened',
    problem: 'storage-refused',
    detail: 'SecurityError: The operation is insecure.',
  })
  await expectServerToAnswer(source, 'storage-refused', 'The operation is insecure.')
})

it('leaves the answers to the server when the worker stops or cannot start', async () => {
  const source = start()
  startedWorkers[0].stop('Script error')
  await expectServerToAnswer(source, 'worker-stopped', 'Script error')

  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        throw new DOMException('Not allowed here', 'SecurityError')
      }
    },
  )
  await expectServerToAnswer(start(), 'worker-stopped', 'Not allowed here')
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
  { name: 'an answer that takes too long', fail: () => vi.advanceTimersByTime(10_000) },
  { name: 'a failed answer', fail: (worker) => worker.answerLastQuestion({ status: 500 }) },
])('never puts what a visitor searched for into a report: $name', async ({ fail }) => {
  const source = start()
  startedWorkers[0].tellPage({ kind: 'opened', version })
  const answerFromCopy = await source
  void answerFromCopy('https://site.example/v1/items?q=my+search&limit=50', {}, () => true)
  fail(startedWorkers[0])
  expect(currentAnswerer()).toMatchObject({
    kind: 'server',
    detail: expect.stringContaining('/v1/items'),
  })
  expect(JSON.stringify(currentAnswerer())).not.toMatch(/my.search|limit=/)
})

it('never puts a query string of an opening that failed into a report', async () => {
  const source = start()
  startedWorkers[0].tellPage({
    kind: 'not-opened',
    problem: 'would-not-open',
    detail: 'TypeError: https://site.example/copy.js?token=secret did not load',
  })
  await expectServerToAnswer(source, 'would-not-open', 'copy.js did not load')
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
  void source.then(() => {
    hasSettled = true
  })
  for (let receivedBytes = 1; receivedBytes <= 10; receivedBytes++) {
    await vi.advanceTimersByTimeAsync(29_000)
    startedWorkers[0].tellPage({ kind: 'downloading', receivedBytes, totalBytes: 20 })
  }
  await vi.advanceTimersByTimeAsync(29_000)
  expect(hasSettled).toBe(false)
  await vi.advanceTimersByTimeAsync(1_000)
  await expectServerToAnswer(source, 'opening-too-slow', '30 seconds')
})

it('hands over to the server when an open copy fails, and says that the copy was lost', async () => {
  const source = start()
  startedWorkers[0].tellPage({ kind: 'opened', version })
  const answerFromCopy = await source
  const answered = answerFromCopy('https://site.example/v1/items', {}, () => true)
  expect(onCopyLost).not.toHaveBeenCalled()
  startedWorkers[0].stop('out of memory')
  expect(await (await answered).json()).toBe('the server')
  expect(onCopyLost).toHaveBeenCalledOnce()
  expect(startedWorkers[0].isTerminated).toBe(true)
  expect(currentAnswerer()).toEqual({
    kind: 'server',
    problem: 'worker-stopped',
    detail: 'out of memory',
  })
})

it('leaves one visit to the server after the browser closed a page whose copy was opening', async () => {
  void start()
  startedWorkers[0].tellPage({ kind: 'opening' })
  resetPersistedStateForTests()
  startedWorkers = []
  await expectServerToAnswer(start(), 'page-was-closed', 'The next visit tries the copy again')
  expect(startedWorkers).toEqual([])

  resetPersistedStateForTests()
  const source = start()
  startedWorkers[0].tellPage({ kind: 'opened', version })
  expect(await source).not.toBe(answerWithoutCopy)
})

it.each<{
  name: string
  fail: (worker: StandInCopyWorker, source: Promise<AnswerSource>) => Promise<unknown>
}>([
  {
    name: 'does not open',
    fail: (worker, source) => {
      worker.tellPage({ kind: 'not-opened', problem: 'would-not-open', detail: 'RuntimeError' })
      return source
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
