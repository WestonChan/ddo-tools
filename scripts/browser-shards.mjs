import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { selectNodeRuntime } from './node-runtime.mjs'

export function reportTests(json) {
  const report = JSON.parse(json)
  const tests = []
  const visitSuites = (suites) => {
    if (!Array.isArray(suites)) throw new Error('suites must be an array')
    for (const suite of suites) {
      if (!Array.isArray(suite?.specs)) throw new Error('specs must be an array')
      for (const spec of suite.specs) {
        if (
          !spec ||
          typeof spec.id !== 'string' ||
          !spec.id ||
          typeof spec.title !== 'string' ||
          typeof spec.file !== 'string' ||
          !spec.file ||
          !Number.isInteger(spec.line) ||
          spec.line < 1 ||
          !Array.isArray(spec.tests) ||
          !spec.tests.length
        )
          throw new Error('each spec needs an id, title, file, line and tests')
        for (const test of spec.tests) {
          const project = test?.projectId ?? test?.projectName
          if (
            typeof project !== 'string' ||
            !Array.isArray(test?.results) ||
            test.results.some(
              (result) =>
                !['passed', 'failed', 'timedOut', 'skipped', 'interrupted'].includes(
                  result?.status,
                ),
            )
          )
            throw new Error('each test needs a project and results with valid statuses')
          tests.push({
            key: JSON.stringify([spec.id, project]),
            label: `${spec.file}:${spec.line} ${spec.title} [${project}]`,
            hasRun: test.results.length > 0,
          })
        }
      }
      if (suite.suites !== undefined) visitSuites(suite.suites)
    }
  }
  visitSuites(report?.suites)
  return tests
}

function parsedTests(json, name) {
  try {
    return { tests: reportTests(json), problems: [] }
  } catch (error) {
    return {
      tests: [],
      problems: [`${name}: Invalid Playwright JSON report: ${error.message}`],
    }
  }
}

export function browserShardCoverage(listJson, shardReports) {
  const parsedList = parsedTests(listJson, 'Test list')
  const problems = [...parsedList.problems]
  const listedTests = new Map(parsedList.tests.map((test) => [test.key, test]))
  if (!listedTests.size) problems.push('Test list is empty')
  if (!shardReports.length) problems.push('No shard reports found')
  const runsByTest = new Map()
  const shards = shardReports.map(({ name, json }) => {
    const parsedShard = parsedTests(json, name)
    problems.push(...parsedShard.problems)
    const runTests = new Map(
      parsedShard.tests.filter((test) => test.hasRun).map((test) => [test.key, test]),
    )
    for (const test of runTests.values()) {
      const runs = runsByTest.get(test.key) ?? { test, shards: [] }
      runs.shards.push(name)
      runsByTest.set(test.key, runs)
    }
    return { name, runCount: runTests.size }
  })
  for (const test of listedTests.values()) {
    if (!runsByTest.has(test.key)) problems.push(`Listed but not run: ${test.label}`)
  }
  for (const { test, shards } of runsByTest.values()) {
    if (shards.length > 1)
      problems.push(`Run by more than one shard: ${test.label} (${shards.join(', ')})`)
    if (!listedTests.has(test.key)) problems.push(`Run but not listed: ${test.label}`)
  }
  return { listedCount: listedTests.size, runCount: runsByTest.size, shards, problems }
}

export function playwrightListing(env = process.env) {
  const listingEnv = { ...env }
  delete listingEnv.PLAYWRIGHT_JSON_OUTPUT_FILE
  delete listingEnv.PLAYWRIGHT_JSON_OUTPUT_DIR
  delete listingEnv.PLAYWRIGHT_JSON_OUTPUT_NAME
  const list = spawnSync(
    process.execPath,
    ['node_modules/@playwright/test/cli.js', 'test', '--list', '--reporter=json'],
    { env: listingEnv, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
  )
  if (list.error) throw list.error
  if (list.status !== 0)
    throw new Error(`Playwright test listing failed (${list.status}): ${list.stderr + list.stdout}`)
  return list.stdout
}

if (import.meta.main) {
  selectNodeRuntime()
  try {
    const [directory, ...extraArguments] = process.argv.slice(2)
    if (!directory || extraArguments.length)
      throw new Error('Usage: node scripts/browser-shards.mjs <directory of downloaded reports>')
    const shardReports = readdirSync(directory, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
      .map((entry) => join(entry.parentPath, entry.name))
      .sort()
      .map((name) => ({ name, json: readFileSync(name, 'utf8') }))
    const coverage = browserShardCoverage(playwrightListing(), shardReports)
    for (const shard of coverage.shards) console.log(`${shard.name}: ${shard.runCount} tests run`)
    console.log(
      `Overall: ${coverage.runCount} unique tests run; ${coverage.listedCount} tests listed`,
    )
    for (const problem of coverage.problems) console.error(problem)
    if (coverage.problems.length) process.exitCode = 1
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
