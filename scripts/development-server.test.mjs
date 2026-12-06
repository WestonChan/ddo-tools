import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { startDevelopmentServer } from './development-server.mjs'

async function developmentOptions(context, plugin) {
  const root = await mkdtemp(join(tmpdir(), 'ddo-warmup-'))
  context.after(() => rm(root, { recursive: true, force: true }))
  return {
    root,
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [plugin],
  }
}

test('readiness waits for imported modules to finish transforming', async (context) => {
  const dependencyStarted = Promise.withResolvers()
  const releaseDependency = Promise.withResolvers()
  let transformed = false
  const options = await developmentOptions(context, {
    name: 'gated-dependency',
    resolveId(id) {
      if (id === '/entry.js' || id === '/dependency.js') return id
    },
    load(id) {
      if (id === '/entry.js') return 'import "/dependency.js"'
      if (id === '/dependency.js') return 'export const ready = true'
    },
    async transform(code, id) {
      if (id !== '/dependency.js') return
      dependencyStarted.resolve()
      await releaseDependency.promise
      transformed = true
      return code
    },
  })
  let finished = false
  const starting = startDevelopmentServer(options, ['/entry.js']).then((server) => {
    finished = true
    context.after(() => server.close())
    return server
  })
  await dependencyStarted.promise
  await new Promise((resolve) => setImmediate(resolve))
  const finishedBeforeDependency = finished
  releaseDependency.resolve()
  const server = await starting
  await server.environments.client.waitForRequestsIdle()
  assert.equal(finishedBeforeDependency, false, 'readiness must wait for the imported dependency')
  assert.equal(transformed, true)
})

test('a broken entry rejects startup and releases its server', async (context) => {
  const options = await developmentOptions(context, {
    name: 'broken-entry',
    resolveId(id) {
      if (id === '/broken.tsx') return id
    },
    load(id) {
      if (id === '/broken.tsx') return 'export default () => <div'
    },
  })
  await assert.rejects(
    startDevelopmentServer(options, ['/broken.tsx']).then(async (server) => {
      await server.close()
    }),
    /parse|syntax|transform/i,
  )
})
