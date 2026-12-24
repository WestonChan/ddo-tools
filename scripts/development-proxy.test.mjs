import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { preview, resolveConfig } from 'vite'
import { startDevelopmentServer } from './development-server.mjs'

const siteConfiguration = { configLoader: 'runner', logLevel: 'silent' }
const loopback = { host: '127.0.0.1', port: 0 }
const localhostCredentials = {
  cookie: 'another_project_session=signed-in',
  authorization: 'Basic YW5vdGhlcjpwcm9qZWN0',
}

async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'))
}

async function createTemporaryDirectory(context) {
  const directory = await mkdtemp(join(tmpdir(), 'ddo-proxy-'))
  context.after(() => rm(directory, { recursive: true, force: true }))
  return directory
}

async function startEchoingSite(context) {
  const site = createServer(({ url, headers }, response) => {
    const { host, accept, cookie, authorization } = headers
    response.end(JSON.stringify({ address: url, host, accept, cookie, authorization }))
  })
  await new Promise((resolve) => site.listen(0, '127.0.0.1', resolve))
  context.after(() => site.close())
  return `127.0.0.1:${site.address().port}`
}

async function startDevelopmentServerInFrontOf(proxy, context) {
  return startDevelopmentServer(
    {
      ...siteConfiguration,
      cacheDir: await createTemporaryDirectory(context),
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { ...loopback, ws: false, proxy },
    },
    [],
  )
}

async function startPreviewServerInFrontOf(proxy, context) {
  const outDir = await createTemporaryDirectory(context)
  await writeFile(join(outDir, 'index.html'), '<div id="root"></div>')
  return preview({ ...siteConfiguration, build: { outDir }, preview: loopback, server: { proxy } })
}

test('the development and preview servers ask the live site for game data', async () => {
  const { homepage } = await readJson('../package.json')
  for (const isPreview of [false, true]) {
    const resolved = await resolveConfig(
      siteConfiguration,
      'serve',
      'development',
      'development',
      isPreview,
    )
    const { proxy } = isPreview ? resolved.preview : resolved.server
    assert.equal(proxy?.['/v1/']?.target, new URL(homepage).origin)
  }
})

for (const [serverName, startServerInFrontOf] of [
  ['development', startDevelopmentServerInFrontOf],
  ['preview', startPreviewServerInFrontOf],
]) {
  test(`the ${serverName} server passes on every documented API address and no page, without localhost credentials`, async (context) => {
    const { paths } = await readJson('../src/lib/api/openapi/v1.json')
    const addresses = Object.keys(paths).map(
      (path) =>
        `${path.replaceAll('{slug}', 'legendary-stygian-wrath')}?q=a+b&sort=-name&sort=slug`,
    )
    assert.notEqual(addresses.length, 0)
    const siteHost = await startEchoingSite(context)
    const server = await startServerInFrontOf({ '/v1/': { target: `http://${siteHost}` } }, context)
    context.after(() => server.close())
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`
    for (const address of addresses) {
      const response = await fetch(`${origin}${address}`, {
        headers: { accept: 'application/json', ...localhostCredentials },
      })
      assert.deepEqual(await response.json(), {
        address,
        host: siteHost,
        accept: 'application/json',
      })
    }
    const page = await fetch(`${origin}/resources/items`, { headers: { accept: 'text/html' } })
    assert.match(await page.text(), /<div id="root">/)
  })
}
