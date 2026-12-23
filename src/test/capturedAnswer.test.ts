import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { capturedAnswer, capturedParameter, capturedRejection } from './capturedAnswer'

const REJECTED_SORT = 'src/lib/api/fixtures/rejected-sort.json'
const CAPTURED_PACKS = 'src/lib/api/fixtures/adventure-packs.json'

it('answers with the captured status and the exact captured bytes', async () => {
  const response = capturedRejection(REJECTED_SORT)
  expect(response.status).toBe(400)
  expect(response.headers.get('content-type')).toBe('application/json')
  expect(await response.text()).toBe(readFileSync(REJECTED_SORT, 'utf8'))
})

it('reads a successful capture as a 200 and refuses it as a rejection', () => {
  expect(capturedAnswer(CAPTURED_PACKS).status).toBe(200)
  expect(() => capturedRejection(CAPTURED_PACKS)).toThrow('is not a rejection')
})

it('refuses a file the capture manifest does not name', () => {
  expect(() => capturedAnswer('src/lib/api/fixtures/invented.json')).toThrow('Unknown API capture')
})

it('reads the value a captured request asked for', () => {
  expect(capturedParameter(REJECTED_SORT, 'sort')).toBe('bogus')
  expect(() => capturedParameter(REJECTED_SORT, 'pack')).toThrow('has no pack parameter')
})
