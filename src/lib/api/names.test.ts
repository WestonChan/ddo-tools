import { expect, it } from 'vitest'
import { apiName, apiReference, nullableApiName } from './names'

const pack = { id: 1, slug: 'demon-sands', name: 'Demon Sands' }
const path = '/v1/quests'
const field = 'quests[0].pack'

it('reads each name as text or a reference and preserves null only when allowed', () => {
  expect(apiName(pack, path, field)).toBe(apiName(pack.name, path, field))
  expect(nullableApiName(null, path, field)).toBeNull()
  expect(apiReference(pack, path, field + '.')).toEqual({ name: pack.name, slug: pack.slug })
})

it.each([null, undefined, 1, [[]], {}, { name: 1 }])('rejects a required name of %j', (value) => {
  expect(() => apiName(value, path, field)).toThrow(`${path}: ${field}`)
})

it.each([null, undefined, 5, '', 'a/b'])('rejects a reference slug of %j', (slug) => {
  expect(() => apiReference({ ...pack, slug }, path, field + '.')).toThrow(`${path}: ${field}.slug`)
})
