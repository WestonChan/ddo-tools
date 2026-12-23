import { expect, it } from 'vitest'
import { assertApiResponseFields } from './client'
import { responseErrorMessage } from './responseErrorMessage'

it('gives the message of the response error a reader throws, and null when it reads the response', () => {
  const readName = (response: unknown) => (): void =>
    assertApiResponseFields(response, '/v1/items/test', { name: 'string' })
  expect(responseErrorMessage(readName({ name: 'Bloodstone' }))).toBeNull()
  expect(responseErrorMessage(readName({}))).toBe('Invalid response for /v1/items/test: name')
})

it('lets an error that is not about the response through', () => {
  const defect = new TypeError('Reader defect')
  expect(() =>
    responseErrorMessage(() => {
      throw defect
    }),
  ).toThrow(defect)
})
