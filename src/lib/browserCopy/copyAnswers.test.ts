import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnswerSource } from '../api/answerSource'
import { StandInCopyWorker } from '../../test/standInCopyWorker'
import { answersFromCopy } from './copyAnswers'
import type { CopyError } from './copyProblems'

const SITE = 'https://site.example'
const answerWithoutCopy = vi.fn<AnswerSource>()
const onFailure = vi.fn<(error: CopyError) => void>()

let worker: StandInCopyWorker
let answerFromCopy: AnswerSource

beforeEach(() => {
  vi.useFakeTimers()
  answerWithoutCopy.mockReset().mockImplementation((url) => Promise.resolve(Response.json({ url })))
  onFailure.mockReset()
  worker = new StandInCopyWorker()
  answerFromCopy = answersFromCopy(worker as unknown as Worker, { answerWithoutCopy, onFailure })
})

afterEach(() => {
  vi.useRealTimers()
})

function ask(
  pathAndQuery: string,
  { isOnScreen = () => true, signal }: { isOnScreen?: () => boolean; signal?: AbortSignal } = {},
): Promise<Response> {
  return answerFromCopy(SITE + pathAndQuery, { signal }, isOnScreen)
}

function askedPaths(): string[] {
  return worker.questions.map(({ pathAndQuery }) => pathAndQuery)
}

const isOffScreen = (): boolean => false

describe('the answers', () => {
  it('come back as the server’s would, whatever their status', async () => {
    const found = ask('/v1/items?q=ring&limit=50')
    expect(askedPaths()).toEqual(['/v1/items?q=ring&limit=50'])
    worker.answerLastQuestion({ body: '{"total":1}' })
    const response = await found
    expect([response.status, response.ok]).toEqual([200, true])
    expect(await response.json()).toEqual({ total: 1 })

    const missing = ask('/v1/items/nope')
    worker.answerLastQuestion({ status: 404, body: '{"error":"not found"}' })
    expect((await missing).status).toBe(404)
    expect(onFailure).not.toHaveBeenCalled()
    expect(await (await missing).text()).toBe('{"error":"not found"}')
    expect(answerWithoutCopy).not.toHaveBeenCalled()
  })

  it('follow a renamed slug to its new address', async () => {
    const renamed = ask('/v1/items/old-name?view=full')
    worker.answerLastQuestion({ status: 308, location: '/v1/items/new-name?view=full', body: '' })
    expect(askedPaths()).toEqual(['/v1/items/old-name?view=full', '/v1/items/new-name?view=full'])
    worker.answerLastQuestion({ body: '{"slug":"new-name"}' })
    expect(await (await renamed).json()).toEqual({ slug: 'new-name' })
  })

  it('end addresses that redirect in circles as a failed request, and keep the copy', async () => {
    const circling = ask('/v1/items/a').catch((error: unknown) => error)
    for (let redirect = 0; redirect < 6; redirect++) {
      worker.answerLastQuestion({ status: 308, location: '/v1/items/a', body: '' })
    }
    expect(await circling).toBeInstanceOf(TypeError)
    expect(worker.questions).toHaveLength(6)
    expect(onFailure).not.toHaveBeenCalled()
    void ask('/v1/feats')
    expect(askedPaths().at(-1)).toBe('/v1/feats')
  })
})

describe('the order of the questions', () => {
  it('is one at a time: the screen’s in order, then the rest from the newest', async () => {
    void ask('/v1/running', { isOnScreen: isOffScreen })
    void ask('/v1/older-prefetch', { isOnScreen: isOffScreen })
    void ask('/v1/first-on-screen')
    void ask('/v1/newer-prefetch', { isOnScreen: isOffScreen })
    void ask('/v1/second-on-screen')
    expect(askedPaths()).toEqual(['/v1/running'])
    for (let answer = 0; answer < 5; answer++) worker.answerLastQuestion()
    expect(askedPaths()).toEqual([
      '/v1/running',
      '/v1/first-on-screen',
      '/v1/second-on-screen',
      '/v1/newer-prefetch',
      '/v1/older-prefetch',
    ])
  })

  it('goes by what is on screen when the copy is free, not when the question came', () => {
    const onScreenPaths = new Set(['/v1/left-behind'])
    const askFor = (path: string): void =>
      void ask(path, { isOnScreen: () => onScreenPaths.has(path) })
    askFor('/v1/running')
    askFor('/v1/left-behind')
    askFor('/v1/opened-later')
    askFor('/v1/newest')
    onScreenPaths.clear()
    onScreenPaths.add('/v1/opened-later')
    worker.answerLastQuestion()
    expect(askedPaths()).toEqual(['/v1/running', '/v1/opened-later'])
  })
})

describe('a request that is aborted', () => {
  it('leaves the queue and rejects as fetch does', async () => {
    void ask('/v1/running')
    const abortController = new AbortController()
    const aborted = ask('/v1/aborted', { signal: abortController.signal })
    void ask('/v1/next')
    abortController.abort()
    await expect(aborted).rejects.toBe(abortController.signal.reason)
    worker.answerLastQuestion()
    expect(askedPaths()).toEqual(['/v1/running', '/v1/next'])
    await expect(ask('/v1/late', { signal: abortController.signal })).rejects.toBe(
      abortController.signal.reason,
    )
  })

  it('rejects at once while the copy works on it, and the next one waits for the copy', async () => {
    const abortController = new AbortController()
    const aborted = ask('/v1/running', { signal: abortController.signal })
    void ask('/v1/next')
    abortController.abort()
    await expect(aborted).rejects.toBe(abortController.signal.reason)
    expect(askedPaths()).toEqual(['/v1/running'])
    worker.answerLastQuestion({ status: 308, location: '/v1/renamed', body: '' })
    expect(askedPaths()).toEqual(['/v1/running', '/v1/next'])
  })
})

describe('a copy that fails', () => {
  it.each<{ name: string; fail: () => void; problem: string; detail: string }>([
    {
      name: 'answers with an error of its own',
      fail: () =>
        worker.tellPage({
          kind: 'could-not-answer',
          questionNumber: worker.questions[0].questionNumber,
          detail: 'RuntimeError: unreachable',
        }),
      problem: 'answer-failed',
      detail: 'RuntimeError: unreachable',
    },
    {
      name: 'takes longer than 10 seconds',
      fail: () => vi.advanceTimersByTime(10_000),
      problem: 'answer-too-slow',
      detail: '/v1/running',
    },
    {
      name: 'answers that its database failed',
      fail: () => worker.answerLastQuestion({ status: 500, body: '{"error":"internal error"}' }),
      problem: 'answer-failed',
      detail: '500 for /v1/running',
    },
    {
      name: 'has its worker stop',
      fail: () => worker.stop('out of memory'),
      problem: 'worker-stopped',
      detail: 'out of memory',
    },
  ])('and $name leaves every request to the server', async ({ fail, problem, detail }) => {
    const running = ask('/v1/running?limit=50')
    const waiting = ask('/v1/waiting', { isOnScreen: isOffScreen })
    fail()
    expect(onFailure).toHaveBeenCalledOnce()
    expect(onFailure.mock.calls[0][0]).toMatchObject({
      problem,
      message: detail,
    })
    expect(await (await running).json()).toEqual({ url: `${SITE}/v1/running?limit=50` })
    expect(await (await waiting).json()).toEqual({ url: `${SITE}/v1/waiting` })
    expect(await (await ask('/v1/later')).json()).toEqual({ url: `${SITE}/v1/later` })
    expect(askedPaths()).toEqual(['/v1/running?limit=50'])

    worker.stop('again')
    vi.advanceTimersByTime(60_000)
    expect(onFailure).toHaveBeenCalledOnce()
  })

  it('is not one that answers within 10 seconds each time', () => {
    for (let answer = 0; answer < 4; answer++) {
      void ask(`/v1/items/${answer}`)
      vi.advanceTimersByTime(9_000)
      worker.answerLastQuestion()
    }
    vi.advanceTimersByTime(60_000)
    expect(onFailure).not.toHaveBeenCalled()
  })

  it('does not ask the server for what was aborted', async () => {
    const abortController = new AbortController()
    const aborted = ask('/v1/running', { signal: abortController.signal }).catch(() => 'aborted')
    abortController.abort()
    worker.stop('out of memory')
    expect(await aborted).toBe('aborted')
    expect(answerWithoutCopy).not.toHaveBeenCalled()
  })
})
