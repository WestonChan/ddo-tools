import { afterEach, describe, expect, it } from 'vitest'
import { reportAnswerer, type GameDataAnswerer } from './browserCopy/copyReport'
import { REPOSITORY_URL, githubIssueUrls, urlWithoutQueryOrFragment } from './githubIssue'

describe('urlWithoutQueryOrFragment', () => {
  it('keeps origin + pathname, strips query and hash', () => {
    expect(urlWithoutQueryOrFragment('https://example.com/a/b?token=abc#frag')).toBe(
      'https://example.com/a/b',
    )
  })

  it('returns the URL unchanged when there is no query or hash', () => {
    expect(urlWithoutQueryOrFragment('https://example.com/a/b')).toBe('https://example.com/a/b')
  })

  it('strips both query and hash when both present', () => {
    expect(urlWithoutQueryOrFragment('https://example.com/?a=1&b=2#section')).toBe(
      'https://example.com/',
    )
  })

  it('falls back to a simple split when URL parsing fails', () => {
    expect(urlWithoutQueryOrFragment('not-a-url?a=1#x')).toBe('not-a-url')
  })
})

describe('githubIssueUrls', () => {
  it('truncates an oversized body to keep the complete new-issue URL below 8000 characters', () => {
    const error = new Error('Long diagnostic')
    error.stack = 'x'.repeat(10_000)
    const { newIssueUrl } = githubIssueUrls(error, 'bug', 'Game data error')
    expect(newIssueUrl.length).toBeLessThan(8000)
    expect(new URL(newIssueUrl).searchParams.get('body')).toContain('**Error:** Long diagnostic')
  })

  it('also bounds a title derived from an oversized error message', () => {
    const { newIssueUrl } = githubIssueUrls(new Error('x'.repeat(10_000)), 'bug')
    expect(newIssueUrl.length).toBeLessThan(8000)
    expect(new URL(newIssueUrl).searchParams.get('title')?.length).toBeLessThanOrEqual(200)
  })
  it('includes extra issue context without changing existing error and page details', () => {
    const { newIssueUrl } = githubIssueUrls(
      new Error('Invalid response'),
      'bug',
      'Game data error',
      undefined,
      ['**API path:** /v1/items/7', '**Site version:** 0.0.60'],
    )
    const issueUrl = new URL(newIssueUrl)
    expect(issueUrl.searchParams.get('body')).toContain('**Error:** Invalid response')
    expect(issueUrl.searchParams.get('body')).toContain('**API path:** /v1/items/7')
    expect(issueUrl.searchParams.get('body')).toContain('**Site version:** 0.0.60')
  })
  it('points at the ddo-tools repo, not ddo-builder', () => {
    expect(REPOSITORY_URL).toBe('https://github.com/WestonChan/ddo-tools')
    const { searchUrl, newIssueUrl } = githubIssueUrls()
    expect(searchUrl).toContain('https://github.com/WestonChan/ddo-tools/issues')
    expect(newIssueUrl).toContain('https://github.com/WestonChan/ddo-tools/issues/new')
  })

  it('encodes a single label into both labels= and label: search query', () => {
    const { searchUrl, newIssueUrl } = githubIssueUrls(undefined, 'db-loading')
    expect(searchUrl).toContain('label%3Adb-loading')
    expect(newIssueUrl).toContain('labels=db-loading')
  })

  it('encodes an array of labels as comma-separated', () => {
    const { searchUrl, newIssueUrl } = githubIssueUrls(undefined, ['runtime', 'not-found'])
    expect(searchUrl).toContain('label%3Aruntime')
    expect(searchUrl).toContain('label%3Anot-found')
    expect(newIssueUrl).toContain('labels=runtime,not-found')
  })

  it('produces a GitHub-style bug-report body template when no error is supplied', () => {
    const { newIssueUrl } = githubIssueUrls()
    const body = decodeURIComponent(newIssueUrl.split('body=')[1] ?? '')
    expect(body).toContain('Describe the bug')
    expect(body).toContain('To reproduce')
    expect(body).toContain('Expected behavior')
    expect(body).toContain('Screenshots')
    expect(body).toContain('Additional context')
  })

  it('uses preferredTitle as the issue title when provided', () => {
    const { newIssueUrl } = githubIssueUrls(undefined, [], 'My report')
    expect(newIssueUrl).toContain('title=My%20report')
  })

  it('falls back to "User report" title for user reports without context', () => {
    const { newIssueUrl } = githubIssueUrls()
    expect(newIssueUrl).toContain('title=User%20report')
  })

  it('includes error message and stack trace in the body when error has a stack', () => {
    const err = new Error('something broke')
    err.stack = 'Error: something broke\n  at foo'
    const { newIssueUrl } = githubIssueUrls(err)
    const body = decodeURIComponent(newIssueUrl.split('body=')[1] ?? '')
    expect(body).toContain('something broke')
    expect(body).toContain('Stack trace:')
    expect(body).toContain('at foo')
  })

  it('omits the stack section when error has no stack', () => {
    const err = new Error('no stack')
    delete err.stack
    const { newIssueUrl } = githubIssueUrls(err)
    const body = decodeURIComponent(newIssueUrl.split('body=')[1] ?? '')
    expect(body).toContain('no stack')
    expect(body).not.toContain('Stack trace:')
  })

  it('extracts title from error message before the first em-dash or colon', () => {
    const err = new Error('Failed to fetch DB: 404 Not Found')
    const { newIssueUrl } = githubIssueUrls(err)
    expect(newIssueUrl).toContain('title=Failed%20to%20fetch%20DB')
    expect(newIssueUrl).not.toContain('title=Failed%20to%20fetch%20DB%3A%20404')
  })

  it('falls back to "Untitled error" when error message is empty or punctuation only', () => {
    const emptyMessageError = new Error('')
    const punctuationOnlyError = new Error(':')
    expect(githubIssueUrls(emptyMessageError).newIssueUrl).toContain('title=Untitled%20error')
    expect(githubIssueUrls(punctuationOnlyError).newIssueUrl).toContain('title=Untitled%20error')
  })

  it('includes Sentry event ID and replay URL in body when provided', () => {
    const err = new Error('x')
    const { newIssueUrl } = githubIssueUrls(err, [], undefined, {
      eventId: 'evt_test',
      replayUrl: 'https://sentry.io/replay/abc',
    })
    const body = decodeURIComponent(newIssueUrl.split('body=')[1] ?? '')
    expect(body).toContain('Sentry event:')
    expect(body).toContain('evt_test')
    expect(body).toContain('Replay:')
    expect(body).toContain('https://sentry.io/replay/abc')
  })

  it('omits Sentry context when not provided', () => {
    const err = new Error('x')
    const { newIssueUrl } = githubIssueUrls(err)
    const body = decodeURIComponent(newIssueUrl.split('body=')[1] ?? '')
    expect(body).not.toContain('Sentry event:')
    expect(body).not.toContain('Replay:')
  })

  it('includes sanitized URL and browser UA in the body when window is available', () => {
    const { newIssueUrl } = githubIssueUrls()
    const body = decodeURIComponent(newIssueUrl.split('body=')[1] ?? '')
    expect(body).toContain('URL:')
    expect(body).toContain('Browser:')
  })

  it('produces no labels= param and a bare search query when labels is empty', () => {
    const { searchUrl, newIssueUrl } = githubIssueUrls()
    expect(searchUrl).toBe(`${REPOSITORY_URL}/issues?q=is%3Aopen`)
    expect(newIssueUrl).not.toContain('labels=')
  })
})

describe('the game data line of every report', () => {
  afterEach(() => reportAnswerer({ kind: 'server', problem: null, detail: null }))

  it.each<{ answerer: GameDataAnswerer; line: string }>([
    {
      answerer: {
        kind: 'copy',
        version: {
          apiCommit: '18e528f0fbb439ee5e1e6650a1e3defc01261d9d',
          builtAt: '2026-12-25T02:32:35Z',
        },
      },
      line: 'from the copy in this browser, commit 18e528f, data of 2026-12-25',
    },
    {
      answerer: { kind: 'server', problem: 'unsupported-browser', detail: 'WebAssembly' },
      line: 'from the server, because this browser lacks something the copy needs (WebAssembly)',
    },
    {
      answerer: { kind: 'server', problem: 'answer-failed', detail: 'x'.repeat(5_000) },
      line: `from the server, because the copy failed while answering (${'x'.repeat(200)})`,
    },
    { answerer: { kind: 'server', problem: null, detail: null }, line: 'from the server' },
    {
      answerer: { kind: 'opening-copy', download: null },
      line: 'from nowhere yet, the copy in this browser was still being opened',
    },
  ])('says that the answers come $line', ({ answerer, line }) => {
    reportAnswerer(answerer)
    for (const error of [undefined, new Error('Invalid response')]) {
      const body = new URL(githubIssueUrls(error).newIssueUrl).searchParams.get('body')
      expect(body?.split('\n\n')).toContain(`**Game data:** ${line}`)
    }
  })
})
