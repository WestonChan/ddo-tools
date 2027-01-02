import assert from 'node:assert/strict'
import { test } from 'node:test'
import published from '../src/lib/browserCopy/fixtures/earlierPair.json' with { type: 'json' }
import { checkApi, checkPublishedCopy } from './api-preflight.mjs'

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

test('accepts a published copy with answers this site reads; refuses other shapes and failures', async (context) => {
  const address = 'http://example.test/browser-api/'
  const description = {
    ...published.earlier_pairs[0],
    answer_shapes: 'ours',
    api_commit: '18e528f',
    dataset: { built_at: '2026-12-25T02:32:35Z' },
  }
  let answer = () => Response.json(description)
  context.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(String(url), 'http://example.test/browser-api/latest.json')
    return answer()
  })
  assert.deepEqual(await checkPublishedCopy(address, 'ours'), description)
  await assert.rejects(checkPublishedCopy(address, 'theirs'), /ours.*theirs/s)
  await assert.rejects(checkPublishedCopy(address, 'ours', 'different-build'), /commit/i)
  answer = () => Response.json(published)
  const [earlier] = published.earlier_pairs
  assert.deepEqual(await checkPublishedCopy(address, earlier.answer_shapes, 'first'), earlier)
  await assert.rejects(checkPublishedCopy(address, earlier.answer_shapes, 'second'), /commit/i)
  answer = () => new Response('', { status: 503 })
  await assert.rejects(checkPublishedCopy(address, 'ours'), /503/)
  answer = () => new Response('<!doctype html>')
  await assert.rejects(checkPublishedCopy(address, 'ours'), /did not answer with JSON/)
})
