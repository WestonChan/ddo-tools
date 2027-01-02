import * as Sentry from '@sentry/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { apiUrl } from './api'
import { initializeSentry } from './sentry'

vi.unmock('@sentry/react')

const envelopes: string[] = []
const minifiedCss = '.a{background:url(/x.png)}.b{color:#fff}'
const captureFetch = vi.fn(async (_url: RequestInfo | URL, options?: RequestInit) => {
  if (options?.body) envelopes.push(await new Response(options.body).text())
  return new Response()
})
let replayParts: string[]

beforeAll(async () => {
  vi.stubEnv('SENTRY_DSN', 'https://key@sentry.invalid/1')
  vi.stubEnv('DEV', true)
  vi.stubGlobal('__SENTRY_BROWSER_BUNDLE__', true)
  captureFetch.toString = () => 'function fetch() { [native code] }'
  vi.stubGlobal('fetch', captureFetch)

  const punctuation = ";{}(),'"
  const firstPage = '/resources/items?q=Ring;LinkedMarker#firstFragmentMarker'
  const nextPage = '/resources/items?q=Ring' + punctuation + 'nextPageMarker#nextFragmentMarker'
  const request =
    apiUrl('/v1/items', { q: 'Ring' }) +
    punctuation +
    'nextRequestMarker&limit=10#requestFragmentMarker'
  history.replaceState(null, '', firstPage)
  const link = document.createElement('a')
  link.href = apiUrl('/v1/items', { q: 'Ring' }) + punctuation + 'firstRequestMarker'
  link.dataset.label = 'café'
  const style = document.createElement('style')
  style.append(
    document.createTextNode(minifiedCss),
    document.createTextNode('.c{background:url("/c.png?q=Ring;cssMarker")}'),
  )
  const sheet = document.createElement('style')
  link.setAttribute('style', 'background:url(/inline.png?q=Ring;inlineMarker);color:#abc')
  const root = document.createElement('div')
  root.id = 'root'
  const shell = document.createElement('div')
  shell.className = 'app-shell'
  root.append(shell)
  document.body.append(link, style, sheet, root)
  sheet.sheet!.insertRule('.d{background:url("/d.png?q=Ring;sheetMarker");color:#def}')
  await fetch(link.href)

  initializeSentry()
  await vi.dynamicImportSettled()
  const replay =
    Sentry.getClient()?.getIntegrationByName<ReturnType<typeof Sentry.replayIntegration>>('Replay')
  expect(replay?.getReplayId()).toBeTruthy()
  shell.click()
  sheet.sheet!.insertRule(
    '.e{background:url("/e.png?q=Ring;ruleMarker");color:#fed;clip-path:url(#clip)}',
  )
  link.setAttribute('style', 'background:url(/changed.png?q=Ring;changedMarker);color:#bbb')
  history.pushState(null, '', nextPage)
  const requestFinished = new Promise<void>((resolve) => {
    Sentry.getClient()?.on('spanEnd', (span) => {
      if (Sentry.spanToJSON(span).attributes['sentry.op'] === 'http.client') resolve()
    })
  })
  await Sentry.startSpan({ name: 'search items' }, async () => {
    await fetch(request)
  })
  await requestFinished
  Sentry.addBreadcrumb({
    category: 'search',
    data: { rule: request, attributes: { style: nextPage } },
  })
  Sentry.captureException(new Error('Search failed'))
  Sentry.captureMessage('Try again? See #42', {
    extra: {
      links: [
        location.href,
        nextPage,
        request,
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
      _cssText: '/v1/items?q=Ring;extraMarker',
      diagnostic: "Failed at '/v1/items?q=quotedMarker' (https://example.org/a?x=anotherMarker)",
    },
  })
  vi.setSystemTime(Date.now() + 6000)
  await replay?.flush()
  await replay?.stop()
  await Sentry.flush()

  const replayBody = envelopes.find((body) => body.includes('"type":"replay_event"'))
  if (!replayBody) throw new Error('Sentry did not send a replay envelope')
  replayParts = replayBody.split('\n')
})

afterAll(async () => {
  await Sentry.close()
  document.body.replaceChildren()
  history.replaceState(null, '', '/')
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('keeps page and request queries and fragments out of every Sentry envelope', () => {
  const sent = envelopes.join('\n')
  const events = envelopes.filter((body) => body.includes('"type":"event"'))
  expect(events.some((body) => body.includes('"value":"Search failed"'))).toBe(true)
  expect(events.some((body) => body.includes('"message":"Try again? See #42"'))).toBe(true)
  expect(events.join('\n')).toContain('"category":"fetch"')
  expect(events.join('\n')).toContain('"category":"navigation"')
  expect(events.join('\n')).toContain('"category":"ui.click"')
  expect(events.join('\n')).toContain('div#root > div.app-shell')

  const spans = envelopes.filter((body) => body.includes('"type":"span"')).join('\n')
  expect(spans).toContain('search items')
  expect(spans).toContain('/resources/items')
  expect(spans).toContain('/v1/items')

  const [, , event, recordingHeader, segmentHeader, recording] = replayParts
  expect(event).toContain('"urls":[')
  expect(JSON.parse(recordingHeader).type).toBe('replay_recording')
  expect(JSON.parse(recordingHeader).length).toBe(
    new TextEncoder().encode(segmentHeader + '\n' + recording).length,
  )
  expect(JSON.parse(recording)).toBeInstanceOf(Array)
  expect(recording).toContain('"href":"' + location.origin + '/resources/items')
  expect(recording).toContain('"href":"' + apiUrl('/v1/items'))
  expect(recording).toContain('resource.fetch')
  expect(recording).toContain('"category":"search"')

  expect(recording).toContain(
    JSON.stringify('.e{background:url("/e.png");color:#fed;clip-path:url(#clip)}'),
  )
  expect(recording).toContain('"isStyle":true')
  expect(recording).toContain('"_cssText":')
  expect(recording).toContain(minifiedCss.replace('/x.png', location.origin + '/x.png'))
  expect(recording).toContain('/d.png')
  expect(recording).toContain('/c.png')
  expect(recording).toContain('/inline.png);color:#abc')
  expect(recording).toContain('/changed.png);color:#bbb')

  expect(sent.match(/\w*Marker|\?q=|\?other=|limit=10|\/empty[?#]/g)).toBeNull()
  expect(sent).toContain('color:#fff')
  expect(sent).toContain("Failed at '/v1/items' (https://example.org/a)")
  expect(sent).toContain('GET /v1/items after navigation')
})

it.each(['TextEncoder', 'Uint8Array'])(
  'refuses a binary recording from %s without sending any part of the replay envelope',
  async (source) => {
    const transport = Sentry.getClient()?.getTransport()
    if (!transport) throw new Error('Sentry did not initialize its transport')
    const [headers, eventHeader, event, recordingHeader, ...recording] = replayParts
    const encoded = new TextEncoder().encode(recording.join('\n'))
    const bytes = source === 'TextEncoder' ? encoded : new Uint8Array(encoded)
    const requestsBefore = captureFetch.mock.calls.length
    const delivery = transport.send([
      JSON.parse(headers),
      [
        [JSON.parse(eventHeader), JSON.parse(event)],
        [JSON.parse(recordingHeader), bytes],
      ],
    ])
    await expect.soft(delivery).rejects.toThrow('Cannot check binary Sentry data for private URLs')
    await transport.flush()
    expect(captureFetch).toHaveBeenCalledTimes(requestsBefore)
  },
)
