import { CopyError } from '../browserCopy/copyProblems'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { capturedRejection } from '../../test/capturedAnswer'
import {
  answerFromServer,
  chooseAnswerSource,
  requestAnswersFor,
  startAnswerSource,
  type AnswerSource,
} from './answerSource'
import { API_TIMEOUT_ERROR, apiUrl, fetchApiJson, isApiError, type ApiError } from './client'

afterEach(() => {
  chooseAnswerSource(() => answerFromServer)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function refuseServerRequests(): void {
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('The server was asked'))
}

function chooseSlowlyStartedSource(): (answerSource: AnswerSource) => void {
  let finishStarting: (answerSource: AnswerSource) => void = () => {}
  const slowlyStartedSource = new Promise<AnswerSource>((resolve) => {
    finishStarting = resolve
  })
  chooseAnswerSource(() => slowlyStartedSource)
  return finishStarting
}

async function apiErrorOf(request: Promise<unknown>): Promise<ApiError> {
  const error: unknown = await request.then(
    () => undefined,
    (caught: unknown) => caught,
  )
  if (!isApiError(error)) throw new Error(`Expected an ApiError, got ${String(error)}`)
  return error
}

describe('fetchApiJson with a chosen answer source', () => {
  it('refuses before any source is chosen without fetching', async () => {
    refuseServerRequests()
    vi.resetModules()
    const client = await import('./client')
    await expect(client.fetchApiJson('/v1/items')).rejects.toThrow()
    expect(fetch).not.toHaveBeenCalled()
  })
  it('refuses a body still being read when the source is replaced', async () => {
    let finishBody: () => void = () => {}
    const response = new Response(
      new ReadableStream({
        start(controller) {
          finishBody = () => {
            controller.enqueue(new TextEncoder().encode('{"version":"first"}'))
            controller.close()
          }
        },
      }),
    )
    chooseAnswerSource(() => () => Promise.resolve(response))
    const pending = fetchApiJson('/v1/version')
    await vi.waitFor(() => expect(response.bodyUsed).toBe(true))
    chooseAnswerSource(() => () => Promise.resolve(Response.json({ version: 'second' })))
    await expect(fetchApiJson('/v1/version')).resolves.toEqual({ version: 'second' })
    finishBody()
    await expect(pending).rejects.toMatchObject({ kind: 'api-response' })
  })

  it('passes on the copy problem itself', async () => {
    const failure = new CopyError('no-room', 'Quota')
    chooseAnswerSource(() => () => Promise.reject(failure))
    await expect(fetchApiJson('/v1/items')).rejects.toBe(failure)
  })
  it('asks the chosen source, and not the server, for the same address and headers', async () => {
    refuseServerRequests()
    const answerSource = vi.fn<AnswerSource>(() => Promise.resolve(Response.json({ total: 3 })))
    chooseAnswerSource(() => answerSource)
    await expect(fetchApiJson('/v1/items', { q: 'ring' }, 'reload')).resolves.toEqual({ total: 3 })
    expect(answerSource).toHaveBeenCalledExactlyOnceWith(
      apiUrl('/v1/items', { q: 'ring' }),
      {
        headers: { accept: 'application/json' },
        cache: 'reload',
      },
      expect.any(Function),
    )
  })

  it.each<{ name: string; answer: () => Promise<Response> }>([
    {
      name: 'a missing row',
      answer: () => Promise.resolve(capturedRejection('src/lib/api/fixtures/missing-item.json')),
    },
    {
      name: 'a rejected parameter',
      answer: () => Promise.resolve(capturedRejection('src/lib/api/fixtures/rejected-sort.json')),
    },
    {
      name: 'a failure inside the API',
      answer: () => Promise.resolve(new Response('{"error":"failed"}', { status: 500 })),
    },
    {
      name: 'a body that is not JSON',
      answer: () => Promise.resolve(new Response('<!doctype html>')),
    },
    { name: 'no answer', answer: () => Promise.reject(new TypeError('Failed to fetch')) },
  ])('gives the same error for $name as the server does', async ({ answer }) => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(answer)
    const serverError = await apiErrorOf(fetchApiJson('/v1/items/nope'))

    refuseServerRequests()
    chooseAnswerSource(() => answer)
    const chosenSourceError = await apiErrorOf(fetchApiJson('/v1/items/nope'))

    expect(chosenSourceError).toMatchObject({
      kind: serverError.kind,
      httpStatus: serverError.httpStatus,
      message: serverError.message,
      responseErrorText: serverError.responseErrorText,
    })
  })

  it('lets another source take longer than 30 seconds to start and to answer', async () => {
    vi.useFakeTimers()
    refuseServerRequests()
    const finishStarting = chooseSlowlyStartedSource()
    const answered = fetchApiJson('/v1/items').catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(120_000)
    finishStarting(
      (_url, { signal }) =>
        new Promise((resolve, reject) => {
          signal?.addEventListener('abort', () => reject(signal.reason))
          setTimeout(() => resolve(Response.json({ total: 1 })), 59_000)
        }),
    )
    await vi.advanceTimersByTimeAsync(59_000)
    expect(await answered).toEqual({ total: 1 })
  })

  it('ends a server request at 30 seconds', async () => {
    const controller = new AbortController()
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal)
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
        }),
    )
    const error = apiErrorOf(fetchApiJson('/v1/items'))
    expect(timeout).toHaveBeenCalledExactlyOnceWith(30_000)
    controller.abort(new DOMException('timed out', 'TimeoutError'))
    expect((await error).kind).toBe(API_TIMEOUT_ERROR)
  })
})

describe('startAnswerSource', () => {
  it('starts a chosen source once, whether asked early or by the first request', async () => {
    refuseServerRequests()
    const startSource = vi.fn(() =>
      Promise.resolve<AnswerSource>(() => Promise.resolve(Response.json({}))),
    )
    chooseAnswerSource(startSource)
    expect(startSource).not.toHaveBeenCalled()
    void startAnswerSource()
    expect(startSource).toHaveBeenCalledOnce()
    await fetchApiJson('/v1/items')
    void startAnswerSource()
    expect(startSource).toHaveBeenCalledOnce()

    chooseAnswerSource(startSource)
    await Promise.all([fetchApiJson('/v1/items'), fetchApiJson('/v1/feats')])
    expect(startSource).toHaveBeenCalledTimes(2)
  })
})

describe('requestAnswersFor', () => {
  it('tells a source, even one that starts later, whether each answer is for the screen', async () => {
    refuseServerRequests()
    const finishStarting = chooseSlowlyStartedSource()
    let isListOnScreen = true
    const answers = [
      requestAnswersFor(
        () => isListOnScreen,
        () => fetchApiJson('/v1/items'),
      ),
      fetchApiJson('/v1/feats'),
    ]
    const isOnScreenByPath = new Map<string, () => boolean>()
    finishStarting((url, _request, isAnswerOnScreen) => {
      isOnScreenByPath.set(new URL(url).pathname, isAnswerOnScreen)
      return Promise.resolve(Response.json({}))
    })
    await Promise.allSettled(answers)
    expect(isOnScreenByPath.get('/v1/items')?.()).toBe(true)
    expect(isOnScreenByPath.get('/v1/feats')?.()).toBe(false)
    isListOnScreen = false
    expect(isOnScreenByPath.get('/v1/items')?.()).toBe(false)
  })

  it('no longer speaks for later requests when the asking code throws', async () => {
    refuseServerRequests()
    const answerSource = vi.fn<AnswerSource>(() => Promise.resolve(Response.json({})))
    chooseAnswerSource(() => answerSource)
    expect(() =>
      requestAnswersFor(
        () => true,
        () => {
          throw new Error('asking failed')
        },
      ),
    ).toThrow('asking failed')
    await fetchApiJson('/v1/items').catch(() => undefined)
    expect(answerSource).toHaveBeenCalledOnce()
    expect(answerSource.mock.calls[0][2]()).toBe(false)
  })
})
