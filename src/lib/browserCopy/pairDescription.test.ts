import { describe, expect, it } from 'vitest'
import { browserCopyDescription as latest } from '../../test/browserCopyDescription'
import beforeItemSearch from './fixtures/beforeItemSearch.json'
import { readPairDescription } from './pairDescription'

function withField(path: string, value: unknown): unknown {
  const changed: unknown = structuredClone(latest)
  const fieldNames = path.split('.')
  const lastFieldName = fieldNames.pop()!
  const owner = fieldNames.reduce<unknown>(
    (node, fieldName) => (node as Record<string, unknown>)[fieldName],
    changed,
  )
  ;(owner as Record<string, unknown>)[lastFieldName] = value
  return changed
}

describe('readPairDescription', () => {
  it('reads the description with the current API answers', () => {
    expect(readPairDescription(latest)).toEqual({ description: latest, refusal: null })
  })

  it('ignores fields it does not use', () => {
    const extended = withField('kept_files', 'renamed one day')
    expect(readPairDescription(extended)).toEqual({ description: extended, refusal: null })
  })

  it('refuses the published pair from before item search evidence', () => {
    expect(readPairDescription(beforeItemSearch)).toEqual({
      description: null,
      refusal: 'other-answer-shapes',
    })
  })

  it.each([
    ['with the fields of this one', withField('format', 2)],
    ['with other fields', { format: 2, files: [] }],
  ])('names another format %s', (_fields, otherFormat) => {
    expect(readPairDescription(otherFormat)).toEqual({
      description: null,
      refusal: 'unknown-format',
    })
  })

  it.each([
    ['nothing', null],
    ['a list', [latest]],
    ['text', JSON.stringify(latest)],
    ['no format', withField('format', undefined)],
    ['a format in text', withField('format', '1')],
    ['no answer shapes', withField('answer_shapes', undefined)],
    ['no commit', withField('api_commit', undefined)],
    ['an empty commit', withField('api_commit', '')],
    ['no dataset', withField('dataset', undefined)],
    ['no build time', withField('dataset.built_at', null)],
    ['no API file', withField('api', undefined)],
    ['no database file', withField('database', null)],
    ['a file outside the published folder', withField('api.file', '../other-site/api.bin')],
    ['a file at another address', withField('database.file', 'https://example.test/a.bin')],
    ['one file for both', withField('database', latest.api)],
    ['a short hash', withField('api.sha256', 'b225169b460e5ec1')],
    ['a size in text', withField('api.bytes', '1630013')],
    ['a size of nothing', withField('database.bytes', 0)],
    ['no unpacked size', withField('database.unpacked_bytes', undefined)],
  ])('refuses %s', (_name, malformed) => {
    expect(readPairDescription(malformed)).toEqual({
      description: null,
      refusal: 'malformed-description',
    })
  })
})
