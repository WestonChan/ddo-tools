import { afterEach, expect, it, vi } from 'vitest'
import { fetchApiJson, startAnswerSource } from '../api'
import { StandInCopyWorker } from '../../test/standInCopyWorker'
import { CopyQueryClient } from './CopyQueryClient'
import { chooseCopySource, restartCopy } from './copySource'
import { COPY_PROBLEM_CAUSES, type CopyProblem } from './copyProblems'
import {
  currentAnswerer,
  reportAnswerer,
  subscribeToAnswerer,
  subscribeToCopyFailures,
} from './copyReport'
import { countClosedPages, markCopyAsRunning } from './runningMark'

vi.mock('./storedCopy', () => ({ forgetRefusedDownloads: vi.fn() }))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  reportAnswerer({ kind: 'chosen-api' })
})

function startedWorkers(): StandInCopyWorker[] {
  const workers: StandInCopyWorker[] = []
  vi.stubGlobal(
    'Worker',
    class extends StandInCopyWorker {
      constructor() {
        super()
        workers.push(this)
      }
    },
  )
  vi.stubGlobal('caches', {})
  vi.stubGlobal('navigator', { locks: {} })
  return workers
}

const tries: Record<CopyProblem, number> = {
  'unsupported-browser': 1,
  'other-answer-shapes': 1,
  'unknown-format': 1,
  'code-not-loaded': 1,
  'no-room': 1,
  'storage-refused': 1,
  'page-was-closed': 1,
  'copy-unreachable': 2,
  'download-stopped': 2,
  'download-damaged': 2,
  'file-missing': 2,
  'would-not-open': 2,
  'opening-too-slow': 2,
  'worker-stopped': 2,
  'answer-failed': 2,
  'answer-too-slow': 2,
  'malformed-description': 2,
}

const opened = { kind: 'opened', version: { apiCommit: 'first', builtAt: 'today' } } as const

function opening(): {
  workers: StandInCopyWorker[]
  reset: CopyQueryClient['resetQueries']
  outcomes: string[]
  problems: string[]
  done: () => void
} {
  vi.useFakeTimers()
  const workers = startedWorkers()
  const client = new CopyQueryClient()
  const reset = vi.spyOn(client, 'resetQueries')
  const outcomes: string[] = []
  const problems: string[] = []
  const unsubscribe = chooseCopySource(client)
  const stopEvents = subscribeToCopyFailures(({ outcome }) => outcomes.push(outcome))
  const stopState = subscribeToAnswerer(() => {
    const state = currentAnswerer()
    if (state.kind === 'no-copy') problems.push(state.problem)
  })
  const done = (): void => {
    unsubscribe()
    stopEvents()
    stopState()
  }
  void startAnswerSource()
  return { workers, reset, outcomes, problems, done }
}

function fail(worker: StandInCopyWorker, problem: CopyProblem): void {
  worker.tellPage({ kind: 'not-opened', problem, detail: 'failed' })
}

it.each(Object.keys(COPY_PROBLEM_CAUSES) as CopyProblem[])(
  'keeps the opening pending until the last try for %s',
  async (problem) => {
    for (const doesRecover of [false, true]) {
      const { workers, reset, outcomes, problems, done } = opening()
      try {
        const pending = startAnswerSource()
        fail(workers[0], problem)
        const shouldWait = problem === 'download-stopped' || problem === 'copy-unreachable'
        if (shouldWait) {
          await vi.advanceTimersByTimeAsync(1999)
          expect(workers).toHaveLength(1)
          expect(currentAnswerer().kind).toBe('opening-copy')
        }
        await vi.advanceTimersByTimeAsync(shouldWait ? 1 : 0)
        expect(workers).toHaveLength(tries[problem])
        expect(startAnswerSource()).toBe(pending)
        if (tries[problem] === 2) {
          expect(problems).toEqual([])
          expect(outcomes).toEqual(['second-try'])
          if (doesRecover) workers[1].tellPage(opened)
          else fail(workers[1], problem)
        }
        await pending
        expect(problems).toEqual(doesRecover && tries[problem] === 2 ? [] : [problem])
        expect(reset).not.toHaveBeenCalled()
        if (tries[problem] === 1) break
      } finally {
        done()
      }
    }
  },
)

it.each([299999, 300000])(
  'shares the second try with loss until five minutes at %i ms',
  async (elapsed) => {
    const { workers, outcomes, problems, done } = opening()
    try {
      workers[0].tellPage(opened)
      await startAnswerSource()
      workers[0].stop('lost')
      workers[1].tellPage(opened)
      await startAnswerSource()
      await vi.advanceTimersByTimeAsync(elapsed)
      workers[1].stop('lost again')
      if (elapsed === 300000) {
        expect(workers).toHaveLength(3)
        fail(workers[2], 'would-not-open')
        await startAnswerSource()
        expect(outcomes).toEqual(['second-try', 'second-try', 'message'])
        expect(problems).toEqual(['would-not-open'])
      } else {
        expect(workers).toHaveLength(2)
        expect(outcomes).toEqual(['second-try', 'message'])
        expect(problems).toEqual(['worker-stopped'])
      }
    } finally {
      done()
    }
  },
)

it('does not start a third worker when the replacement cannot open', async () => {
  const { workers, problems, outcomes, done } = opening()
  try {
    workers[0].tellPage(opened)
    await startAnswerSource()
    workers[0].stop('lost')
    fail(workers[1], 'download-damaged')
    await vi.advanceTimersByTimeAsync(0)
    expect(workers).toHaveLength(2)
    expect(problems).toEqual(['download-damaged'])
    expect(outcomes).toEqual(['second-try', 'message'])
  } finally {
    done()
  }
})

it.each(['copy-unreachable', 'download-stopped'] as const)(
  'waits offline for a new run after %s',
  async (problem) => {
    const { workers, problems, done } = opening()
    try {
      vi.stubGlobal('navigator', { locks: {}, onLine: false })
      fail(workers[0], problem)
      await vi.advanceTimersByTimeAsync(3000)
      expect(workers).toHaveLength(1)
      expect(problems).toEqual([problem])
      vi.stubGlobal('navigator', { locks: {}, onLine: true })
      window.dispatchEvent(new Event('online'))
      fail(workers[1], problem)
      await vi.advanceTimersByTimeAsync(2000)
      expect(workers).toHaveLength(3)
      workers[2].tellPage(opened)
      await startAnswerSource()
      expect(currentAnswerer().kind).toBe('copy')
    } finally {
      done()
    }
  },
)

it('does not send a retry that has gone offline during the connection pause', async () => {
  const { workers, problems, done } = opening()
  try {
    fail(workers[0], 'copy-unreachable')
    await vi.advanceTimersByTimeAsync(1000)
    vi.stubGlobal('navigator', { locks: {}, onLine: false })
    await vi.advanceTimersByTimeAsync(1000)
    expect(workers).toHaveLength(1)
    expect(problems).toEqual(['copy-unreachable'])
  } finally {
    done()
  }
})

it('starts the duplicate of a running page and clears the count after five working minutes', async () => {
  const stop = markCopyAsRunning()
  const { workers, outcomes, done } = opening()
  try {
    expect(workers).toHaveLength(1)
    expect(outcomes).toEqual(['second-try'])
    workers[0].tellPage(opened)
    await startAnswerSource()
    await vi.advanceTimersByTimeAsync(300000)
    expect(countClosedPages()).toBe(1)
  } finally {
    done()
    stop()
  }
})

it('keeps the mark through reconnect and joins ten clicks to one worker', async () => {
  const workers = startedWorkers()
  const stop = markCopyAsRunning()
  expect(countClosedPages()).toBe(1)
  window.dispatchEvent(new Event('pageshow'))
  const client = new CopyQueryClient()
  const reset = vi.spyOn(client, 'resetQueries')
  const unsubscribe = chooseCopySource(client)
  expect(currentAnswerer().kind).toBe('opening-copy')
  await startAnswerSource()
  expect(currentAnswerer()).toMatchObject({ problem: 'page-was-closed' })
  window.dispatchEvent(new Event('online'))
  await startAnswerSource()
  expect(workers).toHaveLength(0)
  for (let click = 0; click < 10; click++) restartCopy()
  await vi.waitFor(() => expect(workers).toHaveLength(1))
  expect(reset).toHaveBeenCalledOnce()
  workers[0].tellPage({ kind: 'opened', version: { apiCommit: 'first', builtAt: 'today' } })
  await startAnswerSource()
  expect(currentAnswerer().kind).toBe('copy')
  unsubscribe()
  stop()
})

it('resets before rejecting pending questions on the first loss and renews the second try on click', async () => {
  const workers = startedWorkers()
  const client = new CopyQueryClient()
  const reset = vi.spyOn(client, 'resetQueries')
  const unsubscribe = chooseCopySource(client)
  const open = async (index: number): Promise<void> => {
    void startAnswerSource()
    await vi.waitFor(() => expect(workers).toHaveLength(index + 1))
    workers[index].tellPage({
      kind: 'opened',
      version: { apiCommit: String(index), builtAt: 'today' },
    })
    await startAnswerSource()
  }
  await open(0)
  const unanswered = [fetchApiJson('/v1/items'), fetchApiJson('/v1/feats')]
  await vi.waitFor(() => expect(workers[0].questions).toHaveLength(1))
  workers[0].stop('first loss')
  const settled = Promise.allSettled(unanswered)
  expect(workers[0].isTerminated).toBe(true)
  expect(reset).toHaveBeenCalledOnce()
  expect(currentAnswerer().kind).toBe('opening-copy')
  expect((await settled).map((answer) => answer.status)).toEqual(['rejected', 'rejected'])
  await open(1)
  workers[1].stop('second loss')
  expect(currentAnswerer()).toMatchObject({ kind: 'no-copy', problem: 'worker-stopped' })
  expect(reset).toHaveBeenCalledOnce()
  restartCopy()
  await open(2)
  workers[2].stop('third loss')
  expect(currentAnswerer().kind).toBe('opening-copy')
  expect(reset).toHaveBeenCalledTimes(3)
  await open(3)
  unsubscribe()
})
