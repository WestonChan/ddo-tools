import * as Sentry from '@sentry/react'
import { COPY_PROBLEM_CAUSES, type CopyProblem } from './browserCopy/copyProblems'
import {
  currentAnswerer,
  confirmCopyReport,
  subscribeToCopyFailures,
  type CopyFailure,
  subscribeToAnswerer,
  type GameDataAnswerer,
} from './browserCopy/copyReport'
import { COPY_RULES } from './browserCopy/copyRules'
import { isRecord } from './isRecord'
import { cssWithoutUrlDetails, textWithoutUrlDetails } from './urlWithoutQueryOrFragment'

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

const RRWEB_FULL_SNAPSHOT = 2
const RRWEB_INCREMENTAL_SNAPSHOT = 3

type FieldContext = 'envelope' | 'recording' | 'snapshot' | 'attributes' | 'css'

function fieldContext(
  context: FieldContext,
  parent: Record<string, unknown>,
  key: string,
): FieldContext {
  if (context === 'envelope' || context === 'css') return context
  if (context === 'recording') {
    const isSnapshot =
      parent.type === RRWEB_FULL_SNAPSHOT || parent.type === RRWEB_INCREMENTAL_SNAPSHOT
    return key === 'data' && isSnapshot ? 'snapshot' : 'envelope'
  }
  if (context === 'attributes') {
    return key === '_cssText' || key === 'style' ? 'css' : 'envelope'
  }
  if (key === 'attributes' && isRecord(parent.attributes)) return 'attributes'
  if (key === 'textContent' && parent.isStyle === true) return 'css'
  if (key === 'rule' || key === 'replace' || key === 'replaceSync') return 'css'
  if (key === 'value' && typeof parent.property === 'string') return 'css'
  return 'snapshot'
}

function fieldWithoutUrlDetails(field: unknown, context: FieldContext): unknown {
  if (typeof field === 'string') {
    return context === 'css' ? cssWithoutUrlDetails(field) : textWithoutUrlDetails(field)
  }
  if (Array.isArray(field)) return field.map((entry) => fieldWithoutUrlDetails(entry, context))
  if (!isRecord(field)) return field
  return Object.fromEntries(
    Object.entries(field)
      .filter(([key]) => key !== 'url.query' && key !== 'url.fragment' && key !== 'query_string')
      .map(([key, content]) => [
        textWithoutUrlDetails(key),
        fieldWithoutUrlDetails(content, fieldContext(context, field, key)),
      ]),
  )
}

function envelopePartWithoutUrlDetails(part: unknown): unknown {
  return fieldWithoutUrlDetails(JSON.parse(JSON.stringify(part)), 'envelope')
}

const createPrivateTransport: NonNullable<Sentry.BrowserOptions['transport']> = (options) => {
  const transport = Sentry.makeFetchTransport(options)
  return {
    flush: transport.flush,
    async send(envelope) {
      const [headers, items] = envelope
      const cleanItems = items.map(([itemHeaders, payload]) => {
        const cleanHeaders = envelopePartWithoutUrlDetails(itemHeaders) as typeof itemHeaders
        if (ArrayBuffer.isView(payload)) {
          throw new Error('Cannot check binary Sentry data for private URLs')
        }
        if (typeof payload !== 'string') {
          return [cleanHeaders, envelopePartWithoutUrlDetails(payload)]
        }
        const body =
          itemHeaders.type === 'replay_recording'
            ? payload
                .split('\n')
                .map((line) =>
                  JSON.stringify(fieldWithoutUrlDetails(JSON.parse(line), 'recording')),
                )
                .join('\n')
            : textWithoutUrlDetails(payload)
        cleanHeaders.length = new TextEncoder().encode(body).length
        return [cleanHeaders, body]
      })
      return transport.send([envelopePartWithoutUrlDetails(headers), cleanItems] as typeof envelope)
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

export function reportAnswererToSentry(): () => void {
  const sent = new Set<string>()
  const pending = new Map<string, CopyFailure>()
  function send(failure: CopyFailure): void {
    const { problem, detail, outcome } = failure
    const { isSent } = COPY_RULES[problem]
    const key = problem + ':' + outcome
    if (!isSent || sent.has(key)) return
    if (navigator.onLine === false) {
      if (isSent !== 'online') pending.set(key, failure)
      return
    }
    sent.add(key)
    try {
      Sentry.captureMessage(
        `The game data copy failed because ${COPY_PROBLEM_CAUSES[problem]} (${outcome})`,
        {
          level: 'error',
          fingerprint: ['game-data-copy', problem],
          tags: { copy_problem: problem, copy_outcome: outcome },
          extra: { detail },
        },
      )
    } catch {}
  }
  function flushPending(): void {
    if (navigator.onLine === false) return
    pending.forEach(send)
    pending.clear()
  }
  const stopConfirming = Sentry.getClient()?.on('afterSendEvent', (event, response) => {
    const status = response?.statusCode
    const problem = event.tags?.copy_problem
    if (
      status &&
      status >= 200 &&
      status < 300 &&
      typeof problem === 'string' &&
      Object.hasOwn(COPY_RULES, problem)
    )
      confirmCopyReport(problem as CopyProblem)
  })
  window.addEventListener('online', flushPending)
  const stopReporting = subscribeToCopyFailures(send)
  let taggedKind: GameDataAnswerer['kind'] | null = null
  const sendAnswerer = (): void => {
    const answerer = currentAnswerer()
    try {
      if (answerer.kind !== taggedKind) Sentry.setTag('game_data_from', answerer.kind)
      taggedKind = answerer.kind
    } catch {}
  }
  sendAnswerer()
  const stopTagging = subscribeToAnswerer(sendAnswerer)
  return () => {
    stopTagging()
    stopConfirming?.()
    stopReporting()
    window.removeEventListener('online', flushPending)
  }
}
