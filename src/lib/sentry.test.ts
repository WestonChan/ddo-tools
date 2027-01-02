import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Sentry from '@sentry/react'
import { COPY_PROBLEM_CAUSES, CopyError, type CopyProblem } from './browserCopy/copyProblems'
import { reportAnswerer, reportCopyFailure } from './browserCopy/copyReport'
import {
  captureBoundaryError,
  initializeSentry,
  lastSentryEventReference,
  reportAnswererToSentry,
} from './sentry'

describe('initializeSentry', () => {
  const configuredDsn = 'https://key@o0.ingest.sentry.io/0'
  const sentryInitSpy = vi.mocked(Sentry.init)
  let consoleInfoSpy: ReturnType<typeof vi.spyOn>
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(async () => {
    await vi.dynamicImportSettled()
    vi.stubEnv('SENTRY_DSN', configuredDsn)
    sentryInitSpy.mockClear()
    vi.mocked(Sentry.browserTracingIntegration).mockClear()
    vi.mocked(Sentry.replayIntegration).mockClear()
    vi.mocked(Sentry.addIntegration).mockClear()
    consoleInfoSpy = vi.spyOn(console, 'info').mockImplementation(() => {})
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    consoleInfoSpy.mockRestore()
    consoleWarnSpy.mockRestore()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('skips init and logs an info message when no DSN is configured', () => {
    vi.stubEnv('SENTRY_DSN', '')
    initializeSentry()
    expect(sentryInitSpy).not.toHaveBeenCalled()
    expect(consoleInfoSpy).toHaveBeenCalled()
  })

  it.each([
    'https://ddo-tools-abc123-dark-slime.vercel.app/',
    'https://preview.tools.vercel.app:8443/characters',
    'https://tools.vercel.app./',
  ])('skips Sentry, tracing and replay on %s', async (url) => {
    vi.stubGlobal('location', new URL(url))
    initializeSentry()
    await vi.dynamicImportSettled()
    expect(sentryInitSpy).not.toHaveBeenCalled()
    expect(Sentry.browserTracingIntegration).not.toHaveBeenCalled()
    expect(Sentry.replayIntegration).not.toHaveBeenCalled()
    expect(Sentry.addIntegration).not.toHaveBeenCalled()
  })

  it.each([
    'https://ddo-tools.com/',
    'http://localhost:5173/',
    'https://vercel.app.example.com/',
    'https://notvercel.app/',
  ])('initializes error reporting on %s', async (url) => {
    vi.stubGlobal('location', new URL(url))
    initializeSentry()
    expect(sentryInitSpy).toHaveBeenCalledOnce()
  })

  it('starts from the restrictive data collection baseline, never the permissive default', () => {
    initializeSentry()
    const [options] = sentryInitSpy.mock.calls[0]
    expect(options).toEqual(
      expect.objectContaining({
        dataCollection: expect.objectContaining({
          userInfo: false,
          cookies: false,
          urlQueryParams: false,
          httpBodies: [],
          databaseQueryData: false,
          queues: false,
          genAI: { inputs: false, outputs: false },
        }),
      }),
    )
    expect(options).not.toHaveProperty('sendDefaultPii')
  })

  describe.each([
    { mode: 'development', isDevelopment: true, sampleRate: 1 },
    { mode: 'production', isDevelopment: false, sampleRate: 0.1 },
  ])('in $mode', ({ mode, isDevelopment, sampleRate }) => {
    beforeEach(() => {
      vi.stubEnv('MODE', mode)
      vi.stubEnv('DEV', isDevelopment)
    })

    it.each([
      ['navigator.webdriver', { webdriver: true, userAgent: navigator.userAgent }],
      [
        'Claude/',
        { webdriver: false, userAgent: `${navigator.userAgent} Claude/20.3155.1 Safari/537.36` },
      ],
    ])('keeps error capture without tracing or replay for %s', async (_, browser) => {
      vi.stubGlobal('navigator', browser)
      initializeSentry()
      await vi.dynamicImportSettled()
      expect(sentryInitSpy).toHaveBeenCalledOnce()
      const [options] = sentryInitSpy.mock.calls[0]
      expect(options.dsn).toBe(configuredDsn)
      expect(options.enabled).not.toBe(false)
      expect(options.environment).toBe(mode)
      expect(options.integrations).toBeUndefined()
      expect(options.tracesSampleRate).toBeUndefined()
      expect(options.replaysSessionSampleRate).toBeUndefined()
      expect(options.replaysOnErrorSampleRate).toBeUndefined()
      expect(Sentry.browserTracingIntegration).not.toHaveBeenCalled()
      expect(Sentry.replayIntegration).not.toHaveBeenCalled()
      expect(Sentry.addIntegration).not.toHaveBeenCalled()
    })

    it.each([false, undefined])(
      'traces and lazily adds masked replay with webdriver %s',
      async (isWebdriver) => {
        vi.stubGlobal('navigator', { webdriver: isWebdriver, userAgent: navigator.userAgent })
        const tracingSpy = vi.mocked(Sentry.browserTracingIntegration)
        const replaySpy = vi.mocked(Sentry.replayIntegration)
        initializeSentry()
        expect(sentryInitSpy).toHaveBeenCalledOnce()
        const [options] = sentryInitSpy.mock.calls[0]
        expect(options.environment).toBe(mode)
        expect(tracingSpy).toHaveBeenCalledOnce()
        expect(options.integrations).toHaveLength(1)
        expect(options.integrations).toContain(tracingSpy.mock.results[0].value)
        expect(options.tracesSampleRate).toBe(sampleRate)
        expect(options.replaysSessionSampleRate).toBe(sampleRate)
        expect(options.replaysOnErrorSampleRate).toBe(1)
        expect(replaySpy).not.toHaveBeenCalled()
        await vi.dynamicImportSettled()
        expect(replaySpy).toHaveBeenCalledExactlyOnceWith({
          maskAllText: true,
          maskAllInputs: true,
          useCompression: false,
          blockAllMedia: false,
        })
        expect(Sentry.addIntegration).toHaveBeenCalledOnce()
        expect(vi.mocked(Sentry.addIntegration).mock.calls[0][0]).toBe(
          replaySpy.mock.results[0].value,
        )
      },
    )
  })

  it('does not crash when Sentry.init throws (e.g. malformed DSN)', () => {
    vi.stubEnv('SENTRY_DSN', 'not-a-real-dsn')
    sentryInitSpy.mockImplementationOnce(() => {
      throw new Error('Invalid DSN')
    })
    expect(() => initializeSentry()).not.toThrow()
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining('init failed'),
      expect.anything(),
    )
  })
})

describe('captureBoundaryError', () => {
  const captureExceptionSpy = vi.mocked(Sentry.captureException)

  beforeEach(() => {
    captureExceptionSpy.mockClear()
  })

  it('forwards the error and attaches the React component stack', () => {
    const err = new Error('boom')
    captureBoundaryError(err, { componentStack: '\n  at View\n  at AppLayout' })
    expect(captureExceptionSpy).toHaveBeenCalledOnce()
    const [exception, captureContext] = captureExceptionSpy.mock.calls[0]
    expect(exception).toBe(err)
    expect(captureContext).toEqual({
      contexts: { react: { componentStack: '\n  at View\n  at AppLayout' } },
    })
  })

  it('handles a missing componentStack by passing an empty string', () => {
    captureBoundaryError(new Error('x'), {})
    const [, captureContext] = captureExceptionSpy.mock.calls[0]
    expect(captureContext).toEqual({ contexts: { react: { componentStack: '' } } })
  })

  it('does not throw when Sentry.captureException itself throws', () => {
    captureExceptionSpy.mockImplementationOnce(() => {
      throw new Error('Sentry not initialized')
    })
    expect(() => captureBoundaryError(new Error('x'), {})).not.toThrow()
  })
})

describe('lastSentryEventReference', () => {
  const lastEventIdSpy = vi.mocked(Sentry.lastEventId)
  const getClientSpy = vi.mocked(Sentry.getClient)

  function sentryClient(replayId?: string): ReturnType<typeof Sentry.getClient> {
    return {
      getIntegrationByName: (name: string) =>
        name === 'Replay' && replayId ? { getReplayId: () => replayId } : undefined,
    } as unknown as ReturnType<typeof Sentry.getClient>
  }

  beforeEach(() => {
    lastEventIdSpy.mockReset()
    getClientSpy.mockReset()
  })

  it('returns an empty object when Sentry is not initialized', () => {
    lastEventIdSpy.mockReturnValueOnce(undefined)
    getClientSpy.mockReturnValueOnce(undefined)
    expect(lastSentryEventReference()).toEqual({ eventId: undefined, replayUrl: undefined })
  })

  it.each([
    ['a client', undefined],
    ['the Replay integration', sentryClient()],
  ])('returns the most recent event ID without %s', (_, client) => {
    lastEventIdSpy.mockReturnValueOnce('evt_test')
    getClientSpy.mockReturnValueOnce(client)
    expect(lastSentryEventReference()).toEqual({ eventId: 'evt_test', replayUrl: undefined })
  })

  it('returns a clickable Sentry replay URL when the Replay integration reports a replay ID and SENTRY_ORG is set', () => {
    vi.stubEnv('SENTRY_ORG', 'weston-00')
    lastEventIdSpy.mockReturnValueOnce('evt_a')
    getClientSpy.mockReturnValueOnce(sentryClient('rep_xyz'))
    const sentryEventReference = lastSentryEventReference()
    expect(sentryEventReference.eventId).toBe('evt_a')
    expect(sentryEventReference.replayUrl).toBe('https://weston-00.sentry.io/replays/rep_xyz/')
    vi.unstubAllEnvs()
  })

  it('omits replayUrl when SENTRY_ORG is unset (replay ID alone is not enough to build a link)', () => {
    vi.stubEnv('SENTRY_ORG', '')
    lastEventIdSpy.mockReturnValueOnce('evt_a')
    getClientSpy.mockReturnValueOnce(sentryClient('rep_xyz'))
    const sentryEventReference = lastSentryEventReference()
    expect(sentryEventReference.eventId).toBe('evt_a')
    expect(sentryEventReference.replayUrl).toBeUndefined()
    vi.unstubAllEnvs()
  })

  it('returns an empty object when an underlying Sentry call throws', () => {
    lastEventIdSpy.mockImplementationOnce(() => {
      throw new Error('Sentry broken')
    })
    expect(lastSentryEventReference()).toEqual({})
  })
})

describe('reportAnswererToSentry', () => {
  const setTagSpy = vi.mocked(Sentry.setTag)
  const captureMessageSpy = vi.mocked(Sentry.captureMessage)
  let stopReporting: () => void

  beforeEach(() => {
    setTagSpy.mockReset()
    captureMessageSpy.mockReset()
    stopReporting = reportAnswererToSentry()
  })

  afterEach(() => {
    stopReporting()
    vi.restoreAllMocks()
    reportAnswerer({ kind: 'chosen-api' })
  })

  it('tags later events with who answers, from the start and after each change', () => {
    expect(setTagSpy.mock.calls).toEqual([['game_data_from', 'chosen-api']])
    reportAnswerer({ kind: 'copy', version: { apiCommit: '18e528f', builtAt: '2026-12-25' } })
    expect(setTagSpy).toHaveBeenLastCalledWith('game_data_from', 'copy')
    expect(captureMessageSpy).not.toHaveBeenCalled()
  })

  it.each(Object.keys(COPY_PROBLEM_CAUSES) as CopyProblem[])(
    'reports %s according to its rule',
    (problem) => {
      const outcome =
        problem === 'no-room' || problem === 'storage-refused' || problem === 'storage-failed'
          ? 'from-memory'
          : 'message'
      reportCopyFailure(new CopyError(problem, 'at /v1/items?q=visitorsearch'), outcome)
      if (problem === 'unsupported-browser' || problem === 'storage-refused') {
        expect(captureMessageSpy).not.toHaveBeenCalled()
        return
      }
      expect(captureMessageSpy).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(outcome), {
        level: 'error',
        fingerprint: ['game-data-copy', problem],
        tags: { copy_problem: problem, copy_outcome: outcome },
        extra: { detail: 'at /v1/items' },
      })
    },
  )

  it('passes both outcomes through the real duplicate filter once despite ten retries', async () => {
    const actual = await vi.importActual<typeof Sentry>('@sentry/react')
    const filter = actual.dedupeIntegration()
    const failure = new CopyError('worker-stopped', 'failed')
    for (let click = 0; click <= 10; click++) {
      reportCopyFailure(failure, 'second-try')
      reportCopyFailure(failure, 'message')
    }
    expect(captureMessageSpy).toHaveBeenCalledTimes(2)
    for (const [message, options] of captureMessageSpy.mock.calls) {
      if (typeof options !== 'object' || !('fingerprint' in options))
        throw new Error('Missing event options')
      const event = { message, fingerprint: options.fingerprint }
      expect(
        filter.processEvent!(event, {}, {} as NonNullable<ReturnType<typeof Sentry.getClient>>),
      ).toBe(event)
    }
  })

  it('drops connection failures offline and sends other causes once when online', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    for (const problem of [
      'copy-unreachable',
      'download-stopped',
      'code-not-loaded',
      'worker-stopped',
      'worker-stopped',
    ] as const)
      reportCopyFailure(new CopyError(problem, 'offline'), 'message')
    expect(captureMessageSpy).not.toHaveBeenCalled()
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('online'))
    expect(captureMessageSpy).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      expect.objectContaining({
        tags: { copy_problem: 'worker-stopped', copy_outcome: 'message' },
      }),
    )
  })

  it('never lets a broken Sentry stop the site', () => {
    captureMessageSpy.mockImplementation(() => {
      throw new Error('Sentry broken')
    })
    setTagSpy.mockImplementation(() => {
      throw new Error('Sentry broken')
    })
    expect(() =>
      reportCopyFailure(new CopyError('would-not-open', 'RuntimeError'), 'message'),
    ).not.toThrow()
  })
})
