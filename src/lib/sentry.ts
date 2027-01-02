import * as Sentry from '@sentry/react'
import { COPY_PROBLEM_CAUSES, type CopyProblem } from './browserCopy/copyProblems'
import {
  currentAnswerer,
  subscribeToAnswerer,
  type GameDataAnswerer,
} from './browserCopy/copyReport'
import { urlWithoutQueryOrFragment } from './urlWithoutQueryOrFragment'

const identifyingFieldNamesToDeny = ['forwarded', '-ip', 'remote-', 'via', '-user']

const restrictiveDataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { deny: identifyingFieldNamesToDeny },
    response: { deny: identifyingFieldNamesToDeny },
  },
  httpBodies: [],
  urlQueryParams: { deny: identifyingFieldNamesToDeny },
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  graphQL: { document: false, variables: false },
} satisfies Sentry.BrowserOptions['dataCollection']

export function initializeSentry(): void {
  const dsn = import.meta.env.SENTRY_DSN
  if (!dsn) {
    console.info('[sentry] no DSN configured; skipping init')
    return
  }
  if (/\.vercel\.app\.?$/.test(window.location.hostname)) return
  try {
    const sampleRate = import.meta.env.DEV ? 1.0 : 0.1
    const tracingAndReplay =
      navigator.webdriver || navigator.userAgent.includes('Claude/')
        ? undefined
        : {
            integrations: [Sentry.browserTracingIntegration()],
            tracesSampleRate: sampleRate,
            replaysSessionSampleRate: sampleRate,
            replaysOnErrorSampleRate: 1.0,
          }
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      ...tracingAndReplay,
      dataCollection: restrictiveDataCollection,
      beforeSend(event) {
        if (event.request?.url) {
          event.request.url = urlWithoutQueryOrFragment(event.request.url)
        }
        if (event.request) {
          delete event.request.headers
        }
        delete event.user
        return event
      },
    })
    if (tracingAndReplay) void addMaskedReplay()
  } catch (err) {
    console.warn('[sentry] init failed (likely malformed DSN):', err)
  }
}

async function addMaskedReplay(): Promise<void> {
  try {
    const { maskedReplayIntegration } = await import('./sentryReplay')
    Sentry.addIntegration(maskedReplayIntegration())
  } catch (err) {
    console.warn('[sentry] session replay failed to load:', err)
  }
}

export interface ErrorComponentTrace {
  componentStack?: string | null
}

export function captureBoundaryError(error: unknown, componentTrace: ErrorComponentTrace): void {
  const errorToCapture = error instanceof Error ? error : new Error(String(error))
  try {
    Sentry.captureException(errorToCapture, {
      contexts: { react: { componentStack: componentTrace.componentStack ?? '' } },
    })
  } catch {}
}

export interface SentryEventReference {
  eventId?: string
  replayUrl?: string
}

export function lastSentryEventReference(): SentryEventReference {
  try {
    const eventId = Sentry.lastEventId() ?? undefined
    const replay =
      Sentry.getClient()?.getIntegrationByName<ReturnType<typeof Sentry.replayIntegration>>(
        'Replay',
      )
    const replayId = replay?.getReplayId() ?? undefined
    const organizationSlug = import.meta.env.SENTRY_ORG
    const replayUrl =
      replayId && organizationSlug
        ? `https://${organizationSlug}.sentry.io/replays/${replayId}/`
        : undefined
    return { eventId, replayUrl }
  } catch {
    return {}
  }
}

const LOST_CONNECTION_PROBLEMS: readonly CopyProblem[] = [
  'copy-unreachable',
  'download-stopped',
  'code-not-loaded',
]

export function reportAnswererToSentry(): () => void {
  let taggedKind: GameDataAnswerer['kind'] | null = null
  const sendAnswerer = (): void => {
    const answerer = currentAnswerer()
    try {
      if (answerer.kind !== taggedKind) Sentry.setTag('game_data_from', answerer.kind)
      taggedKind = answerer.kind
      if (answerer.kind !== 'server' || !answerer.problem) return
      if (LOST_CONNECTION_PROBLEMS.includes(answerer.problem)) return
      Sentry.captureMessage(`The server answers because ${COPY_PROBLEM_CAUSES[answerer.problem]}`, {
        level: 'warning',
        tags: { copy_problem: answerer.problem },
        extra: { detail: answerer.detail },
      })
    } catch {}
  }
  sendAnswerer()
  return subscribeToAnswerer(sendAnswerer)
}
