import { describe, expect, it } from 'vitest'
import {
  cssWithoutUrlDetails,
  textWithoutUrlDetails,
  urlWithoutQueryOrFragment,
} from './urlWithoutQueryOrFragment'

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

  it.each([
    ['Error:/v1/items?q=x', 'Error:/v1/items'],
    ['mailto:a@b.c?subject=x', 'mailto:a@b.c'],
    ['blob:https://ddo-tools.com/id#x', 'blob:https://ddo-tools.com/id'],
    ['https://EXAMPLE.org:443/a/../b?q=x', 'https://EXAMPLE.org:443/a/../b'],
  ])('leaves the prefix of %s exactly as written', (address, prefix) => {
    expect(textWithoutUrlDetails(address)).toBe(prefix)
    expect(urlWithoutQueryOrFragment(address)).toBe(prefix)
  })

  it('removes the suffix from relative addresses', () => {
    expect(urlWithoutQueryOrFragment('not-a-url?a=1#x')).toBe('not-a-url')
  })
})

describe('cssWithoutUrlDetails', () => {
  it('keeps same-document SVG references and strips suffixes on external references', () => {
    const local = `fill:url(#g);clip-path:url("#clip");filter:url( '#shadow' )`
    expect(cssWithoutUrlDetails(local + ';mask:url(/icons.svg#mask)')).toBe(
      local + ';mask:url(/icons.svg)',
    )
  })

  it.each([
    '.a{background:url(/x.png)}.b{color:#fff}',
    '.a{background:url(/x.png);color:#fff}',
    '.a{background:url(/x.png),#fff}',
    '.a{background:url(/x.png),linear-gradient(#fff,#000)}',
  ])('preserves minified CSS in replay snapshots: %s', (css) => {
    expect(cssWithoutUrlDetails(css)).toBe(css)
  })

  it.each([';color:#fff', ',#fff', ',url(/b.png)'])(
    'keeps the CSS following an address with a query: %s',
    (following) => {
      expect(cssWithoutUrlDetails(`.a{background:url(/x.png?q=privateMarker)${following}}`)).toBe(
        `.a{background:url(/x.png)${following}}`,
      )
    },
  )

  it('only cuts URL contents in CSS, including quoted and escaped parentheses', () => {
    const css = String.raw`.a{background:url( "/a.png?q=Ring;{}(),'cssMarker" ),url('/b.png#icon'),URL(/c?q=x\)cssMarker);color:#fff}`
    expect(cssWithoutUrlDetails(css)).toBe(
      `.a{background:url( "/a.png" ),url('/b.png'),URL(/c);color:#fff}`,
    )
  })
})

describe('textWithoutUrlDetails', () => {
  it('keeps selector ids while removing address queries and fragments', () => {
    const selector = 'div#root > div > div.app-shell > button#search'
    expect(textWithoutUrlDetails(selector + ' /items#section items?q=ring#results')).toBe(
      selector + ' /items items',
    )
  })

  it.each([';', '{', '}', '(', ')', ',', "'", '),', ";{}(),'"])(
    'keeps %s inside the private suffix',
    (punctuation) => {
      for (const delimiter of ['?', '#']) {
        const address = '/resources/items' + delimiter + 'q=Ring' + punctuation + 'privateMarker'
        expect(textWithoutUrlDetails('GET ' + address + ' failed')).toBe(
          'GET /resources/items failed',
        )
      }
    },
  )

  it('keeps commas in paths and strips everything after the first query or fragment delimiter', () => {
    expect(textWithoutUrlDetails('https://example.org/a,b#privateMarker')).toBe(
      'https://example.org/a,b',
    )
    expect(textWithoutUrlDetails('/v1/items?q=before),afterMarker')).toBe('/v1/items')
  })

  it('removes the whole query even when its value contains parentheses and apostrophes', () => {
    const query = encodeURIComponent("a(b)c'dMarker()'")
    expect(textWithoutUrlDetails('/v1/items?q=' + query)).toBe('/v1/items')
  })
})
