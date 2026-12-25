import { describe, expect, it } from 'vitest'
import openapi from '../api/openapi/v1.json'
import { answerShapes } from '../../test/answerShapes'
import { READABLE_ANSWER_SHAPES } from './readableCopy'

describe('READABLE_ANSWER_SHAPES', () => {
  it('is the value of the API document that types.ts and the mappers were written for', () => {
    expect(
      READABLE_ANSWER_SHAPES,
      'openapi/v1.json has other answers than before: read its diff, change types.ts and the mappers to match, then set READABLE_ANSWER_SHAPES to the received value',
    ).toBe(answerShapes(openapi))
  })
})

interface PageFields {
  [name: string]: { type: string; description?: string }
}

const PAGE_FIELDS: PageFields = {
  total: { type: 'integer', description: 'Rows in all' },
  description: { type: 'string' },
}

function shapesOf(pageFields: PageFields, parameterName = 'limit', prose = 'As written'): string {
  return answerShapes({
    paths: {
      '/v1/items': {
        get: {
          parameters: [{ name: parameterName, description: prose, schema: { type: 'integer' } }],
          responses: { '200': { description: prose, example: { total: prose } } },
        },
      },
    },
    components: {
      schemas: { Page: { type: 'object', description: prose, properties: pageFields } },
    },
  })
}

describe('answerShapes', () => {
  it('stays the same when only prose, examples or the order of keys change', () => {
    const { total, description } = PAGE_FIELDS
    expect(shapesOf(PAGE_FIELDS, 'limit', 'Reworded')).toBe(shapesOf(PAGE_FIELDS))
    expect(shapesOf({ total: { ...total, description: 'Reworded' }, description })).toBe(
      shapesOf(PAGE_FIELDS),
    )
    expect(shapesOf({ description, total })).toBe(shapesOf(PAGE_FIELDS))
  })

  it.each([
    ['a field has another type', shapesOf({ ...PAGE_FIELDS, total: { type: 'string' } })],
    ['a field named description is gone', shapesOf({ total: PAGE_FIELDS.total })],
    [
      'a field named description has another type',
      shapesOf({ ...PAGE_FIELDS, description: { type: 'integer' } }),
    ],
    ['a parameter is renamed', shapesOf(PAGE_FIELDS, 'rows')],
  ])('changes when %s', (_change, changedShapes) => {
    expect(changedShapes).not.toBe(shapesOf(PAGE_FIELDS))
  })
})
