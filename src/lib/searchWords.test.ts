import { it, expect } from 'vitest'
import openapi from './api/openapi/v1.json'
import { searchText, searchRanges } from './searchWords'

it.each(openapi['x-search-word-cases'])(
  'reads the published words and original ranges of $text',
  ({ text, normalized, words, query, ranges }) => {
    expect(searchText(text)).toMatchObject({ normalized, words })
    expect(searchRanges(text, searchText(query).words)).toEqual(ranges)
  },
)
