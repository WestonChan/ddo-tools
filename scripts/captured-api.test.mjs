import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { capturedApi } from './captured-api.mjs'
import checkApiCaptures from './check-api-captures.mjs'
import { startDevelopmentServer } from './development-server.mjs'

test('the test server answers captured addresses, and refuses any other by name instead of passing it on', async (context) => {
  const passedOnAddresses = []
  const site = createServer(({ url }, response) => {
    if (url === '/redirect') {
      response.writeHead(308, { location: origin + '/v1/items/uncaptured-redirect' }).end()
      return
    }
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
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`
  const request = (address) => fetch(origin + address)
  const check = () => checkApiCaptures({ webServer: { url: origin + '/__development_ready' } })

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

  await check()

  const addresses = ['/v1/items/an-item-nobody-captured', '/v1/adventure-packs?limit=68', '/v1/']
  for (const address of addresses) {
    const refusal = await request(address)
    assert.equal(refusal.status, 501, address)
    assert.ok((await refusal.json()).error.includes(address))
  }
  const referer = origin + '/resources/items/former-bracers'
  const redirect = await fetch(`http://127.0.0.1:${site.address().port}/redirect`, {
    headers: { referer },
  })
  assert.equal(redirect.status, 501)
  assert.deepEqual(passedOnAddresses, [])

  await assert.rejects(check(), {
    message: [
      'No capture answered these API requests:',
      ...addresses.map((address) => `${address} from unknown page`),
      `/v1/items/uncaptured-redirect from ${referer}`,
    ].join('\n'),
  })
})
