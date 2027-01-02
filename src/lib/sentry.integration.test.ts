import * as Sentry from '@sentry/react'
import { afterEach, expect, it, vi } from 'vitest'
import { apiUrl } from './api'
import { initializeSentry } from './sentry'

vi.unmock('@sentry/react')

afterEach(async () => {
  await Sentry.close()
  document.body.replaceChildren()
  history.replaceState(null, '', '/')
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('keeps page and request queries and fragments out of every Sentry envelope', async () => {
  const envelopes: string[] = []
  vi.stubEnv('SENTRY_DSN', 'https://key@sentry.invalid/1')
  vi.stubEnv('DEV', true)
  vi.stubGlobal('__SENTRY_BROWSER_BUNDLE__', true)
  async function captureFetch(_url: RequestInfo | URL, options?: RequestInit): Promise<Response> {
    if (options?.body) envelopes.push(await new Response(options.body).text())
    return new Response()
  }
  captureFetch.toString = () => 'function fetch() { [native code] }'
  vi.stubGlobal('fetch', captureFetch)

  history.replaceState(null, '', '/resources/items?q=firstPageMarker#firstFragmentMarker')
  const link = document.createElement('a')
  link.href = apiUrl('/v1/items', { q: 'firstRequestMarker' })
  link.dataset.label = 'café'
  document.body.append(link)
  await fetch(link.href)

  initializeSentry()
  await vi.dynamicImportSettled()
  const replay =
    Sentry.getClient()?.getIntegrationByName<ReturnType<typeof Sentry.replayIntegration>>('Replay')
  expect(replay?.getReplayId()).toBeTruthy()
  history.pushState(null, '', '/resources/items?q=nextPageMarker#nextFragmentMarker')
  const requestFinished = new Promise<void>((resolve) => {
    Sentry.getClient()?.on('spanEnd', (span) => {
      if (Sentry.spanToJSON(span).attributes['sentry.op'] === 'http.client') resolve()
    })
  })
  await Sentry.startSpan({ name: 'search items' }, async () => {
    await fetch(
      apiUrl('/v1/items', { q: 'nextRequestMarker', limit: 10 }) + '#requestFragmentMarker',
    )
  })
  await requestFinished
  Sentry.captureException(new Error('Search failed'))
  Sentry.captureMessage('Try again? See #42', {
    extra: {
      links: [
        location.href,
        '/v1/items?q=' + encodeURIComponent("before(inside)'afterMarker"),
        'GET /v1/items?other=nestedMarker after navigation',
        'items?other=relativeMarker',
        '?q=onlyMarker',
        '/path#anchorMarker',
        '/empty?',
        '/empty#',
        null,
      ],
      [link.href]: 'linked',
      style: 'color:#fff',
      diagnostic: "Failed at '/v1/items?q=quotedMarker' (https://example.org/a?x=anotherMarker)",
    },
  })
  vi.setSystemTime(Date.now() + 6000)
  await replay?.flush()
  await replay?.stop()
  await Sentry.flush()

  const sent = envelopes.join('\n')
  const events = envelopes.filter((body) => body.includes('"type":"event"'))
  expect(events.some((body) => body.includes('"value":"Search failed"'))).toBe(true)
  expect(events.some((body) => body.includes('"message":"Try again? See #42"'))).toBe(true)
  expect(events.join('\n')).toContain('"category":"fetch"')
  expect(events.join('\n')).toContain('"category":"navigation"')

  const spans = envelopes.filter((body) => body.includes('"type":"span"')).join('\n')
  expect(spans).toContain('search items')
  expect(spans).toContain('/resources/items')
  expect(spans).toContain('/v1/items')

  const replayEnvelope = envelopes.find((body) => body.includes('"type":"replay_event"'))
  expect(replayEnvelope).toContain('"urls":[')
  const [, recordingHeader, segmentHeader, recording] =
    replayEnvelope?.match(/({"type":"replay_recording".*})\n(.*)\n(.*)/) ?? []
  expect(JSON.parse(recordingHeader).length).toBe(
    new TextEncoder().encode(segmentHeader + '\n' + recording).length,
  )
  expect(JSON.parse(recording)).toBeInstanceOf(Array)
  expect(recording).toContain('"href":"' + location.origin + '/resources/items')
  expect(recording).toContain('"href":"' + apiUrl('/v1/items'))
  expect(recording).toContain('resource.fetch')

  expect(sent.match(/\w*Marker|\?q=|\?other=|limit=10|\/empty[?#]/g)).toBeNull()
  expect(sent).toContain('color:#fff')
  expect(sent).toContain("Failed at '/v1/items' (https://example.org/a)")
  expect(sent).toContain('GET /v1/items after navigation')
})
