import { describe, it, expect, expectTypeOf, vi, afterEach } from 'vitest'
import {
  API_BASE_URL,
  fetchApiJson,
  fetchApiPage,
  apiUrl,
  API_HTTP_ERROR,
  API_NETWORK_ERROR,
  API_TIMEOUT_ERROR,
  API_RESPONSE_ERROR,
  ApiError,
  apiErrorDescription,
  isApiError,
} from './client'
import { githubIssueUrls } from '../githubIssue'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('apiUrl', () => {
  it('drops empty, undefined and false query values and encodes the rest', () => {
    expect(
      apiUrl('/v1/items', { q: 'a b', limit: 10, raid: false, pack: '', slot: undefined }),
    ).toBe(`${API_BASE_URL}/v1/items?q=a+b&limit=10`)
    expect(apiUrl('/v1/items', { raid: true })).toBe(`${API_BASE_URL}/v1/items?raid=true`)
    expect(apiUrl('/v1/version')).toBe(`${API_BASE_URL}/v1/version`)
  })

  it('appends repeated bonuses and sort keys in order, preserving commas and dropping empty values', () => {
    const url = new URL(
      apiUrl('/v1/items', {
        bonus: ['Strength', '', 'Constitution:Insightful'],
        sort: ['-name', 'minimum_level'],
      }),
    )
    expect(url.searchParams.getAll('bonus')).toEqual(['Strength', 'Constitution:Insightful'])
    expect(url.searchParams.getAll('sort')).toEqual(['-name', 'minimum_level'])
    expect(apiUrl('/v1/items', { bonus: [], sort: [''] })).toBe(`${API_BASE_URL}/v1/items`)
  })
})

describe('API_BASE_URL', () => {
  it.each([
    { configuredUrl: '', expected: 'https://site.example' },
    { configuredUrl: undefined, expected: 'https://site.example' },
    { configuredUrl: 'http://localhost:8089', expected: 'http://localhost:8089' },
    { configuredUrl: 'http://localhost:8089/', expected: 'http://localhost:8089' },
  ])('is $expected when VITE_API_URL is "$configuredUrl"', async ({ configuredUrl, expected }) => {
    vi.stubEnv('VITE_API_URL', configuredUrl)
    vi.stubGlobal('location', new URL('https://site.example/resources/items?q=ring#top'))
    vi.resetModules()
    const client = await import('./client')
    expect(client.API_BASE_URL).toBe(expected)
    expect(client.apiUrl('/v1/version')).toBe(`${expected}/v1/version`)
  })
})

describe('fetchApiPage', () => {
  it('reloads a stale envelope once at the same URL and accepts the current response', async () => {
    const currentPage = { total: 1, limit: 200, offset: 0, items: [{ slug: 'zed' }] }
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...currentPage, items: undefined })))
      .mockResolvedValueOnce(new Response(JSON.stringify(currentPage)))
    await expect(fetchApiPage('/v1/items', 'items', { limit: 200 })).resolves.toEqual({
      total: 1,
      limit: 200,
      offset: 0,
      rows: [{ slug: 'zed' }],
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0][0]).toBe(fetchMock.mock.calls[1][0])
    expect(fetchMock.mock.calls[0][1]).not.toHaveProperty('cache', 'reload')
    expect(fetchMock.mock.calls[1][1]).toHaveProperty('cache', 'reload')
  })

  it('throws the contract error after one reload of an invalid envelope', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify({ total: 1, limit: 200, offset: 0 }))),
      )
    await expect(fetchApiPage('/v1/items', 'items')).rejects.toMatchObject({
      kind: 'api-response',
      message: expect.stringContaining('(items): items'),
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][1]).toHaveProperty('cache', 'reload')
  })

  it('classifies rows that still fail the caller validation after one reload as our bug', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() =>
        Promise.resolve(
          new Response(JSON.stringify({ total: 1, limit: 200, offset: 0, items: [{ slug: 9 }] })),
        ),
      )
    const error = await fetchApiPage<{ slug: string }, 'items'>('/v1/items', 'items', undefined, {
      isValidPage: (page) => page.rows.every((row) => typeof row.slug === 'string'),
      responseErrorMessage: 'Invalid item rows for /v1/items',
    }).catch((caught: unknown) => caught)
    expect(error).toMatchObject({
      kind: API_RESPONSE_ERROR,
      message: 'Invalid item rows for /v1/items',
    })
    expect(apiErrorDescription(error).kind).toBe('our-bug')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it.each(['items', 'equipment_slots'] as const)(
    'extracts typed rows and metadata from the %s key',
    async (rowsKey) => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(
          JSON.stringify({
            total: 202,
            limit: 200,
            offset: 200,
            [rowsKey]: [
              { slug: 'zed', name: 'Zed' },
              { slug: 'abe', name: 'Abe' },
            ],
          }),
        ),
      )
      const page = await fetchApiPage<{ slug: string; name: string }, typeof rowsKey>(
        '/v1/catalog',
        rowsKey,
        { limit: 200, offset: 200 },
      )
      expectTypeOf(page.rows).toEqualTypeOf<{ slug: string; name: string }[]>()
      expect(page).toEqual({
        total: 202,
        limit: 200,
        offset: 200,
        rows: [
          { slug: 'zed', name: 'Zed' },
          { slug: 'abe', name: 'Abe' },
        ],
      })
      expect(vi.mocked(fetch)).toHaveBeenCalledOnce()
      const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]))
      expect(Object.fromEntries(url.searchParams)).toEqual({ limit: '200', offset: '200' })
    },
  )

  it.each([
    { requestedLimit: 1, total: 0, limit: 1, offset: 0, items: [] },
    { requestedLimit: 200, total: 3, limit: 200, offset: 200, items: [] },
    {
      requestedLimit: 20000,
      total: 10001,
      limit: 10000,
      offset: 10000,
      items: [{ slug: 'test-item' }],
    },
  ])(
    'preserves empty and capped pages at offset $offset and total $total',
    async ({ requestedLimit, items, ...metadata }) => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(JSON.stringify({ ...metadata, items })),
      )
      await expect(
        fetchApiPage('/v1/items', 'items', { limit: requestedLimit, offset: metadata.offset }),
      ).resolves.toEqual({
        ...metadata,
        rows: items,
      })
    },
  )

  it.each([
    { name: 'wrong key', body: { total: 0, limit: 100, offset: 0, augments: [] } },
    { name: 'bare array', body: [] },
    { name: 'null', body: null },
    { name: 'scalar', body: 'items' },
    { name: 'missing rows', body: { total: 0, limit: 100, offset: 0 } },
    { name: 'null rows', body: { total: 0, limit: 100, offset: 0, items: null } },
    { name: 'object rows', body: { total: 0, limit: 100, offset: 0, items: {} } },
    ...['total', 'limit', 'offset'].flatMap((field) => [
      {
        name: `missing ${field}`,
        body: { total: 0, limit: 100, offset: 0, items: [], [field]: undefined },
      },
      {
        name: `null ${field}`,
        body: { total: 0, limit: 100, offset: 0, items: [], [field]: null },
      },
      {
        name: `string ${field}`,
        body: { total: 0, limit: 100, offset: 0, items: [], [field]: '100' },
      },
      {
        name: `negative ${field}`,
        body: { total: 0, limit: 100, offset: 0, items: [], [field]: -1 },
      },
      {
        name: `fractional ${field}`,
        body: { total: 0, limit: 100, offset: 0, items: [], [field]: 0.5 },
      },
      {
        name: `unsafe ${field}`,
        body: { total: 0, limit: 100, offset: 0, items: [], [field]: Number.MAX_SAFE_INTEGER + 1 },
      },
    ]),
    { name: 'zero limit', body: { total: 0, limit: 0, offset: 0, items: [] } },
  ])('rejects $name with a tagged response error', async ({ name, body }) => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify(body))),
    )
    const error = await fetchApiPage('/v1/items', 'items').catch((caught: unknown) => caught)
    expect(isApiError(error)).toBe(true)
    expect(error).toMatchObject({ name: 'ApiError', kind: 'api-response' })
    if (!isApiError(error)) throw new Error('Expected ApiError')
    expect(error.message).toContain('/v1/items')
    expect(error.message).toContain('items')
    const failedField = ['total', 'limit', 'offset'].find((field) => name.includes(field))
    if (failedField) expect(error.message).toContain(`: ${failedField}`)
    expect(apiErrorDescription(error).kind).toBe('our-bug')
  })
})

describe('fetchApiJson', () => {
  it('preserves the full API error text separately from the bounded report message', async () => {
    const responseErrorText = `unknown pack "${'x'.repeat(400)}"; accepted values: kept`
    const body = JSON.stringify({ error: responseErrorText })
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status: 400 }))
    await expect(fetchApiJson('/v1/items')).rejects.toMatchObject({
      responseErrorText,
      message: `400 for /v1/items: ${body.slice(0, 300)}…`,
    })
  })

  it.each(['not JSON', 'null', '[]', '{}', '{"error":42}'])(
    'leaves API error text absent for %s',
    async (body) => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status: 400 }))
      await expect(fetchApiJson('/v1/items')).rejects.toMatchObject({ responseErrorText: null })
    },
  )

  it('returns the parsed body on success', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ total: 1 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )
    await expect(fetchApiJson<{ total: number }>('/v1/items')).resolves.toEqual({ total: 1 })
  })

  it('throws a tagged error for a non-OK status with the body as detail', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('{"error":"not found"}', { status: 404, statusText: 'Not Found' }),
    )
    const err = await fetchApiJson('/v1/items/9').catch((e: unknown) => e)
    expect(isApiError(err)).toBe(true)
    if (!isApiError(err)) throw new Error('unreachable')
    expect(err.kind).toBe(API_HTTP_ERROR)
    expect(err.httpStatus).toBe(404)
    expect(err.message).toContain('not found')
    expect(apiErrorDescription(err, { missingResourceName: 'item' }).heading).toBe(
      'This item no longer exists.',
    )
  })

  it('caps a long HTTP response body and keeps its bug-report URL below 8000 characters', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('x'.repeat(10_000), { status: 502 }),
    )
    const error = await fetchApiJson('/v1/items/9').catch((caught: unknown) => caught)
    expect(isApiError(error)).toBe(true)
    if (!isApiError(error)) throw new Error('Expected ApiError')
    expect(error.message).toContain('x'.repeat(300) + '…')
    expect(error.message).not.toContain('x'.repeat(301))
    const { newIssueUrl } = githubIssueUrls(
      error,
      'bug',
      'Game data error: server on /v1/items/9',
      undefined,
      [
        `**API path:** /v1/items/9`,
        '**Site version:** 0.0.60',
        `**API base URL:** ${API_BASE_URL}`,
      ],
    )
    expect(newIssueUrl.length).toBeLessThan(8000)
    expect(new URL(newIssueUrl).searchParams.get('body')).toContain('**API base URL:**')
  })

  it('keeps a Unicode character intact at the HTTP body preview boundary', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('x'.repeat(299) + '😀' + 'x'.repeat(10_000), { status: 502 }),
    )
    const error = await fetchApiJson('/v1/items/9').catch((caught: unknown) => caught)
    expect(isApiError(error)).toBe(true)
    if (!isApiError(error)) throw new Error('Expected ApiError')
    expect(error.message).toContain('x'.repeat(299) + '😀…')
    expect(githubIssueUrls(error, 'bug').newIssueUrl.length).toBeLessThan(8000)
  })

  it('does not leave an extra space when an HTTP status has no text', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Bad request', { status: 400 }))
    await expect(fetchApiJson('/v1/items')).rejects.toMatchObject({
      message: '400 for /v1/items: Bad request',
    })
  })

  it('wraps a failed fetch as a network error', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    const err = await fetchApiJson('/v1/items').catch((e: unknown) => e)
    expect(isApiError(err) && err.kind).toBe(API_NETWORK_ERROR)
    expect(apiErrorDescription(err).hint).toContain('connection')
  })

  it('reports an aborted request as a timeout', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new DOMException('aborted', 'AbortError'))
    const err = await fetchApiJson('/v1/items').catch((e: unknown) => e)
    expect(isApiError(err) && err.kind).toBe(API_TIMEOUT_ERROR)
  })

  it.each(['TimeoutError', 'AbortError'])(
    'recognises %s while reading a server body',
    async (name) => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(
          new ReadableStream({
            start(controller) {
              controller.error(new DOMException('timed out', name))
            },
          }),
        ),
      )
      await expect(fetchApiJson('/v1/items')).rejects.toMatchObject({ kind: API_TIMEOUT_ERROR })
    },
  )

  it('describes unknown errors generically', () => {
    expect(apiErrorDescription(new Error('boom')).heading).toMatch(/went wrong/)
  })

  it('tags an unreadable JSON response with its path', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{invalid'))
    await expect(fetchApiJson('/v1/items/9')).rejects.toMatchObject({
      kind: API_RESPONSE_ERROR,
      message: expect.stringContaining('/v1/items/9: body'),
    })
  })
})

describe('apiErrorDescription', () => {
  it.each([
    {
      error: new ApiError(API_NETWORK_ERROR, 0, 'Failed to fetch'),
      expected: [
        'connection',
        'Could not reach the game-data service.',
        'Check your connection, then retry.',
        true,
        false,
      ],
    },
    {
      error: new ApiError(API_TIMEOUT_ERROR, 0, 'Timed out'),
      expected: [
        'slow',
        'The game-data service is taking too long.',
        'It may be waking up. Retry in a moment.',
        true,
        false,
      ],
    },
    {
      error: new ApiError(API_HTTP_ERROR, 429, '429'),
      expected: ['busy', 'Too many requests.', 'Wait a few seconds, then retry.', true, false],
    },
    {
      error: new ApiError(API_HTTP_ERROR, 500, '500'),
      expected: [
        'server',
        'The game-data service had a problem.',
        'Retry in a moment. If the problem continues, please report a bug.',
        true,
        true,
      ],
    },
    {
      error: new ApiError(API_HTTP_ERROR, 400, 'Unknown query parameter'),
      expected: [
        'our-bug',
        'Something went wrong on our side.',
        "This isn't something you can fix. Please report it so we can.",
        true,
        true,
      ],
    },
    {
      error: new ApiError(API_RESPONSE_ERROR, 0, 'Invalid response'),
      expected: [
        'our-bug',
        'Something went wrong on our side.',
        "This isn't something you can fix. Please report it so we can.",
        true,
        true,
      ],
    },
    {
      error: new TypeError('Cannot read properties of undefined'),
      expected: [
        'our-bug',
        'Something went wrong on our side.',
        "This isn't something you can fix. Please report it so we can.",
        true,
        true,
      ],
    },
    {
      error: 'unexpected throw',
      expected: [
        'our-bug',
        'Something went wrong on our side.',
        "This isn't something you can fix. Please report it so we can.",
        true,
        true,
      ],
    },
  ])('classifies $error', ({ error, expected }) => {
    const description = apiErrorDescription(error)
    expect([
      description.kind,
      description.heading,
      description.hint,
      description.canRetry,
      description.canReport,
    ]).toEqual(expected)
  })

  it('treats a missing single item differently from a missing list endpoint', () => {
    const error = new ApiError(API_HTTP_ERROR, 404, '404 /v1/items/9')
    expect(apiErrorDescription(error, { missingResourceName: 'item' })).toEqual({
      kind: 'not-found',
      heading: 'This item no longer exists.',
      hint: 'Pick another row from the list.',
      canRetry: false,
      canReport: false,
    })
    expect(apiErrorDescription(error).kind).toBe('our-bug')
  })
})
