import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { capturedApi } from './captured-api.mjs'
import { startDevelopmentServer } from './development-server.mjs'

test('the test server answers captured addresses, and refuses any other by name instead of passing it on', async (context) => {
  const passedOnAddresses = []
  const site = createServer(({ url }, response) => {
    passedOnAddresses.push(url)
    response.end('{}')
  })
  await new Promise((resolve) => site.listen(0, '127.0.0.1', resolve))
  context.after(() => site.close())
  const cacheDir = await mkdtemp(join(tmpdir(), 'ddo-captured-api-'))
  context.after(() => rm(cacheDir, { recursive: true, force: true }))
  const server = await startDevelopmentServer(
    {
      configLoader: 'runner',
      logLevel: 'silent',
      cacheDir,
      optimizeDeps: { noDiscovery: true, include: [] },
      server: {
        host: '127.0.0.1',
        port: 0,
        ws: false,
        proxy: { '/v1/': { target: `http://127.0.0.1:${site.address().port}` } },
      },
      plugins: [capturedApi],
    },
    [],
  )
  context.after(() => server.close())
  const request = (address) =>
    fetch(`http://127.0.0.1:${server.httpServer.address().port}${address}`)

  const packs = await request('/v1/adventure-packs?limit=67')
  assert.equal(packs.status, 200)
  assert.equal(
    await packs.text(),
    await readFile('src/lib/api/fixtures/adventure-packs.json', 'utf8'),
  )
  const rejection = await request('/v1/items?bonus=Strength%3ANope')
  assert.equal(rejection.status, 400)
  assert.equal(
    await rejection.text(),
    await readFile('src/lib/api/fixtures/rejected-bonus-type.json', 'utf8'),
  )

  for (const address of [
    '/v1/items/an-item-nobody-captured',
    '/v1/adventure-packs?limit=68',
    '/v1/',
  ]) {
    const refusal = await request(address)
    assert.equal(refusal.status, 501, address)
    assert.ok((await refusal.json()).error.includes(address))
  }
  assert.deepEqual(passedOnAddresses, [])
})
