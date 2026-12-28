import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { playwrightListing } from './browser-shards.mjs'
import { parsedBrowserArguments, shardTestList } from './browser-test-deal.mjs'
import { selectNodeRuntime } from './node-runtime.mjs'

selectNodeRuntime()
const reservation = createServer()
await new Promise((resolve, reject) => {
  reservation.once('error', reject)
  reservation.listen(0, '127.0.0.1', resolve)
})
const port = reservation.address().port
await new Promise((resolve) => reservation.close(resolve))
const artifacts = resolve(`.verification/browser-${Date.now()}-${process.pid}`)
console.log(`Browser artifacts: ${artifacts}`)
delete process.env.NO_COLOR
const env = { ...process.env, DDO_E2E_PORT: String(port), DDO_E2E_ARTIFACTS: artifacts }
try {
  const { playwrightArguments, shard } = parsedBrowserArguments(process.argv.slice(2))
  if (shard) {
    const { suites } = JSON.parse(playwrightListing(env))
    const lines = shardTestList(suites, shard)
    const testList = join(artifacts, 'test-list.txt')
    mkdirSync(artifacts, { recursive: true })
    writeFileSync(testList, lines.join('\n') + '\n')
    playwrightArguments.unshift('--test-list', testList)
    console.log(
      `Shard ${shard.number}/${shard.count} holds ${lines.length} tests; other arguments filter within them`,
    )
  }
  const child = spawn(
    process.execPath,
    ['node_modules/@playwright/test/cli.js', 'test', ...playwrightArguments],
    { stdio: 'inherit', env },
  )
  process.once('SIGINT', () => child.kill('SIGINT'))
  process.once('SIGTERM', () => child.kill('SIGTERM'))
  child.once('error', (error) => {
    console.error(error.message)
    process.exitCode = 1
  })
  child.once('close', (code) => {
    process.exitCode = code ?? 1
  })
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
