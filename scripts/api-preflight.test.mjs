import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkApi } from './api-preflight.mjs'

test('accepts a compatible API and reports its identity; rejects old, malformed and failed APIs', async (context) => {
  let response = {
    schema_version: 51,
    api_commit: 'local-build',
    dataset: { upstream_sha: 'dataset' },
  }
  let status = 200
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(String(url), 'http://example.test/v1/version')
    assert.equal(options.cache, 'no-store')
    return Response.json(response, { status })
  })
  const origin = 'http://example.test'
  assert.deepEqual(await checkApi(origin, 51), response)
  await assert.rejects(checkApi(origin, 52), /schema.*52/i)
  await assert.rejects(checkApi(origin, 51, 'different-build'), /commit/i)
  response = { schema_version: '51' }
  await assert.rejects(checkApi(origin, 51), /schema/i)
  status = 503
  await assert.rejects(checkApi(origin, 51), /503/)
})

test('names the address that answered with a page instead of JSON', async (context) => {
  context.mock.method(
    globalThis,
    'fetch',
    async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }),
  )
  await assert.rejects(checkApi('http://example.test', 51), {
    message: 'http://example.test/v1/version did not answer with JSON',
  })
})
