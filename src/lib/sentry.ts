import * as Sentry from '@sentry/react'
import { COPY_PROBLEM_CAUSES, type CopyProblem } from './browserCopy/copyProblems'
import {
  currentAnswerer,
  subscribeToAnswerer,
  type GameDataAnswerer,
} from './browserCopy/copyReport'
import { textWithoutUrlDetails } from './urlWithoutQueryOrFragment'

const identifyingFieldNamesToDeny = ['forwarded', '-ip', 'remote-', 'via', '-user']

const restrictiveDataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { deny: identifyingFieldNamesToDeny },
    response: { deny: identifyingFieldNamesToDeny },
  },
  httpBodies: [],
  urlQueryParams: false,
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  graphQL: { document: false, variables: false },
} satisfies Sentry.BrowserOptions['dataCollection']

function jsonWithoutUrlDetails(json: string): unknown {
  return JSON.parse(json, (key, field: unknown) => {
    if (key === 'url.query' || key === 'url.fragment' || key === 'query_string') return undefined
    if (typeof field === 'string') return textWithoutUrlDetails(field)
    if (!field || typeof field !== 'object' || Array.isArray(field)) return field
    return Object.fromEntries(
      Object.entries(field).map(([name, content]) => [textWithoutUrlDetails(name), content]),
    )
  })
}

const createPrivateTransport: NonNullable<Sentry.BrowserOptions['transport']> = (options) => {
  const transport = Sentry.makeFetchTransport(options)
  return {
    flush: transport.flush,
    async send(envelope) {
      const [headers, items] = envelope
      const cleanItems = items.map(([itemHeaders, payload]) => {
        const cleanHeaders = jsonWithoutUrlDetails(
          JSON.stringify(itemHeaders),
        ) as typeof itemHeaders
        if (payload instanceof Uint8Array) {
          throw new Error('Cannot check binary Sentry data for private URLs')
        }
        if (typeof payload !== 'string') {
          return [cleanHeaders, jsonWithoutUrlDetails(JSON.stringify(payload))]
        }
        const body =
          itemHeaders.type === 'replay_recording'
            ? payload
                .split('\n')
                .map((line) => JSON.stringify(jsonWithoutUrlDetails(line)))
                .join('\n')
            : textWithoutUrlDetails(payload)
        cleanHeaders.length = new TextEncoder().encode(body).length
        return [cleanHeaders, body]
      })
      return transport.send([
        jsonWithoutUrlDetails(JSON.stringify(headers)),
        cleanItems,
      ] as typeof envelope)
    },
  }
}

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
      transport: createPrivateTransport,
      dataCollection: restrictiveDataCollection,
      beforeSend(event) {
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
