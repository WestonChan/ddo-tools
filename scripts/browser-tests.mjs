import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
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
const child = spawn(
  process.execPath,
  ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)],
  {
    stdio: 'inherit',
    env: { ...process.env, DDO_E2E_PORT: String(port), DDO_E2E_ARTIFACTS: artifacts },
  },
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
