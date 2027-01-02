import { describe, expect, it } from 'vitest'
import { textWithoutUrlDetails, urlWithoutQueryOrFragment } from './urlWithoutQueryOrFragment'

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

describe('textWithoutUrlDetails', () => {
  it.each([
    '.a{background:url(/x.png)}.b{color:#fff}',
    '.a{background:url(/x.png);color:#fff}',
    '.a{background:url(/x.png),#fff}',
    '.a{background:url(/x.png),linear-gradient(#fff,#000)}',
  ])('preserves minified CSS in replay snapshots: %s', (css) => {
    expect(textWithoutUrlDetails(css)).toBe(css)
  })

  it('keeps the CSS around an address with a query', () => {
    expect(textWithoutUrlDetails('.a{background:url(/x.png?q=privateMarker);color:#fff}')).toBe(
      '.a{background:url(/x.png);color:#fff}',
    )
  })

  it('removes the whole query even when its value contains parentheses and apostrophes', () => {
    const query = encodeURIComponent("a(b)c'dMarker()'")
    expect(textWithoutUrlDetails('/v1/items?q=' + query)).toBe('/v1/items')
  })
})
