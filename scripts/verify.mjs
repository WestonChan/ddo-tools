import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { selectNodeRuntime } from './node-runtime.mjs'
import { verifyChecks } from './checks.mjs'

selectNodeRuntime()
const { values } = parseArgs({
  options: {
    browser: { type: 'boolean', default: false },
    out: { type: 'string' },
    help: { type: 'boolean', default: false },
  },
})
if (values.help) {
  console.log(
    'Usage: npm run verify -- [--browser] [--out DIRECTORY]\nRun lint, all unit tests and build; optionally run Playwright. Each check writes a log and report.json records timings, exit codes and the source revision.',
  )
} else {
  const out = resolve(
    values.out ?? `.verification/${new Date().toISOString().replaceAll(':', '-')}-${process.pid}`,
  )
  const checks = [
    { name: 'lint', command: ['npm', 'run', 'lint'] },
    { name: 'unit', command: ['npm', 'run', 'test'] },
    { name: 'build', command: ['npm', 'run', 'build'] },
    ...(values.browser
      ? [{ name: 'browser', command: ['npm', 'run', 'test:e2e'], dependsOn: ['build'] }]
      : []),
  ]
  const controller = new AbortController()
  const cancel = () => controller.abort()
  process.once('SIGINT', cancel)
  process.once('SIGTERM', cancel)
  console.log(`Verification report: ${out}/report.json`)
  const report = await verifyChecks({ root: process.cwd(), out, checks, signal: controller.signal })
  process.removeListener('SIGINT', cancel)
  process.removeListener('SIGTERM', cancel)
  process.exitCode = report.status === 'passed' ? 0 : 1
}
