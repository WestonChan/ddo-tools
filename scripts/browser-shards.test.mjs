import assert from 'node:assert/strict'
import { test } from 'node:test'
import { browserShardCoverage } from './browser-shards.mjs'

const testSpec = (id, results = [], projectId = 'chromium') => ({
  id,
  title: `test ${id}`,
  file: 'sample.spec.ts',
  line: 7,
  tests: [{ projectId, projectName: projectId, results }],
})
const reportJson = (...specs) => JSON.stringify({ suites: [{ specs: [], suites: [{ specs }] }] })
const shardReport = (name, ...specs) => ({ name, json: reportJson(...specs) })
const passedSpec = (id) => testSpec(id, [{ status: 'passed' }])
const listedJson = reportJson(testSpec('first'), testSpec('second'))
const firstShard = () => shardReport('shard-1', passedSpec('first'))
const secondShard = () => shardReport('shard-2', passedSpec('second'))

const expectedProblem = (coverage, text, id) => {
  assert.ok(
    coverage.problems.some(
      (problem) => problem.includes(text) && problem.includes(`sample.spec.ts:7 test ${id}`),
    ),
    JSON.stringify(coverage.problems),
  )
}

test('accepts a clean split through nested suites and counts each shard', () => {
  assert.deepEqual(browserShardCoverage(listedJson, [firstShard(), secondShard()]), {
    listedCount: 2,
    runCount: 2,
    shards: [
      { name: 'shard-1', runCount: 1 },
      { name: 'shard-2', runCount: 1 },
    ],
    problems: [],
  })
})

test('reports every dropped, duplicated and unknown test together', () => {
  const coverage = browserShardCoverage(listedJson, [
    firstShard(),
    shardReport('shard-2', passedSpec('first'), passedSpec('unknown')),
  ])
  assert.equal(coverage.problems.length, 3)
  expectedProblem(coverage, 'Listed but not run', 'second')
  expectedProblem(coverage, 'Run by more than one shard', 'first')
  expectedProblem(coverage, 'Run but not listed', 'unknown')
})

test('detects a missing shard report through its missing tests', () => {
  const coverage = browserShardCoverage(listedJson, [firstShard()])
  expectedProblem(coverage, 'Listed but not run', 'second')
  assert.equal(coverage.runCount, 1)
})

test('does not count a never-reached test even when the report lists it', () => {
  const coverage = browserShardCoverage(listedJson, [
    firstShard(),
    shardReport('shard-2', testSpec('second'), testSpec('unknown')),
  ])
  expectedProblem(coverage, 'Listed but not run', 'second')
  assert.equal(coverage.problems.length, 1)
  assert.equal(coverage.runCount, 1)
})

test('counts retries as one test and skipped results as accounted for', () => {
  const coverage = browserShardCoverage(listedJson, [
    shardReport('shard-1', testSpec('first', [{ status: 'failed' }, { status: 'passed' }])),
    shardReport('shard-2', testSpec('second', [{ status: 'skipped' }])),
  ])
  assert.deepEqual(coverage.problems, [])
  assert.equal(coverage.runCount, 2)
})

test('matches by spec id and project, never by title or location', () => {
  const chromium = testSpec('shared', [{ status: 'passed' }])
  const firefox = testSpec('shared', [{ status: 'passed' }], 'firefox')
  const list = reportJson(chromium, firefox)
  const coverage = browserShardCoverage(list, [shardReport('shard-1', chromium)])
  expectedProblem(coverage, 'Listed but not run', 'shared')
  assert.match(coverage.problems[0], /firefox/)
  assert.deepEqual(
    browserShardCoverage(list, [shardReport('shard-1', chromium, firefox)]).problems,
    [],
  )
})

test('accepts an unnamed project and projectName when projectId is absent', () => {
  const spec = testSpec('unnamed', [{ status: 'passed' }], '')
  delete spec.tests[0].projectId
  assert.deepEqual(
    browserShardCoverage(reportJson(spec), [shardReport('shard-1', spec)]).problems,
    [],
  )
})

test('rejects absent reports and an empty list', () => {
  assert.match(browserShardCoverage(listedJson, []).problems.join('\n'), /No shard reports/)
  assert.match(
    browserShardCoverage(reportJson(), [firstShard()]).problems.join('\n'),
    /list is empty/i,
  )
})

test('rejects malformed JSON and report shapes without hiding other coverage problems', () => {
  const malformedReports = [
    '',
    '{',
    'null',
    '{}',
    '{"suites":{}}',
    '{"suites":[{}]}',
    '{"suites":[{"specs":[],"suites":null}]}',
    reportJson({ ...passedSpec('first'), id: '' }),
    reportJson({ ...passedSpec('first'), title: null }),
    reportJson({ ...passedSpec('first'), file: null }),
    reportJson({ ...passedSpec('first'), line: '7' }),
    reportJson({ ...passedSpec('first'), tests: [] }),
    reportJson({ ...passedSpec('first'), tests: [{ results: [] }] }),
    reportJson({ ...passedSpec('first'), tests: [{ projectId: 'chromium' }] }),
    reportJson(testSpec('first', [null])),
    reportJson(testSpec('first', [{}])),
    reportJson(testSpec('first', [{ status: 'invented' }])),
  ]
  for (const json of malformedReports) {
    const coverage = browserShardCoverage(listedJson, [firstShard(), { name: 'bad', json }])
    assert.ok(
      coverage.problems.some((problem) => problem.startsWith('bad: Invalid')),
      json,
    )
    expectedProblem(coverage, 'Listed but not run', 'second')
    assert.ok(
      browserShardCoverage(json, [firstShard()]).problems.some((problem) =>
        problem.startsWith('Test list: Invalid'),
      ),
      json,
    )
  }
})
