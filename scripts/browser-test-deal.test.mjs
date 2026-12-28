import assert from 'node:assert/strict'
import { execFile, spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { reportTests } from './browser-shards.mjs'
import { parsedBrowserArguments, shardTestList } from './browser-test-deal.mjs'

test('removes either spelling of --shard and preserves the other arguments in order', () => {
  const playwrightArguments = ['landing.spec.ts', '--grep', 'page', '--list']
  for (const option of [['--shard=2/3'], ['--shard', '2/3']]) {
    assert.deepEqual(
      parsedBrowserArguments(['landing.spec.ts', ...option, '--grep', 'page', '--list']),
      {
        playwrightArguments,
        shard: { number: 2, count: 3 },
      },
    )
  }
  assert.deepEqual(parsedBrowserArguments(playwrightArguments), {
    playwrightArguments,
    shard: undefined,
  })
})

test('leaves everything after -- for Playwright', () => {
  const playwrightArguments = [
    '--list',
    '--',
    '--shard=1/2',
    '--shard',
    '--test-list=tests.txt',
    '--test-list',
  ]
  assert.deepEqual(parsedBrowserArguments(['--shard=2/3', ...playwrightArguments]), {
    playwrightArguments,
    shard: { number: 2, count: 3 },
  })
  assert.deepEqual(parsedBrowserArguments(playwrightArguments), {
    playwrightArguments,
    shard: undefined,
  })
})

test('rejects missing, malformed and out-of-range shard numbers', () => {
  for (const fraction of [
    '',
    '3',
    '0/12',
    '13/12',
    '1/0',
    'a/b',
    '1.5/2',
    '1/2x',
    '1/2/3',
    '1/9007199254740992',
  ]) {
    assert.throws(() => parsedBrowserArguments([`--shard=${fraction}`]), /--shard.*N\/M/)
  }
  assert.throws(() => parsedBrowserArguments(['--shard']), /--shard.*N\/M/)
  assert.throws(() => parsedBrowserArguments(['--shard', '--list']), /--shard.*N\/M/)
})

test('rejects a second shard even across spellings', () => {
  assert.throws(
    () => parsedBrowserArguments(['--shard', '1/2', '--list', '--shard=1/2']),
    /--shard.*once/,
  )
})

test('rejects a caller’s --test-list only when dealing a shard', () => {
  for (const list of [['--test-list=tests.txt'], ['--test-list', 'tests.txt']]) {
    assert.deepEqual(parsedBrowserArguments(list), { playwrightArguments: list, shard: undefined })
    for (const shard of [['--shard=1/2'], ['--shard', '1/2']]) {
      assert.throws(() => parsedBrowserArguments([...shard, ...list]), /--shard.*--test-list/)
      assert.throws(() => parsedBrowserArguments([...list, ...shard]), /--shard.*--test-list/)
    }
  }
})

const listedSpec = (file, title, ...projects) => ({
  file,
  title,
  tests: projects.map((projectName) => ({ projectName, results: [] })),
})
const gallery = 'gallery.spec.ts'
const focus = 'layout/focus.spec.ts'
const suites = [
  {
    file: gallery,
    specs: [
      listedSpec(gallery, 'wide > narrow', 'chromium'),
      listedSpec(gallery, 'narrow', 'chromium'),
    ],
    suites: [
      {
        title: 'shared page',
        specs: [listedSpec(gallery, 'opens', 'chromium', '')],
        suites: [
          {
            title: 'menu',
            specs: [listedSpec(gallery, 'closes', 'chromium', '')],
          },
        ],
      },
      { title: 'shared page', specs: [listedSpec(gallery, 'reloads', 'chromium')] },
    ],
  },
  {
    file: focus,
    specs: [listedSpec(focus, 'ring', 'chromium', '')],
    suites: [
      { title: 'shared page', specs: [listedSpec(focus, 'opens', 'chromium')] },
      { title: '', specs: [listedSpec(focus, 'tabs', ''), listedSpec(focus, 'returns', '')] },
    ],
  },
]
const cards = [
  ['[chromium] › gallery.spec.ts › wide > narrow'],
  ['[chromium] › gallery.spec.ts › narrow'],
  [
    '[chromium] › gallery.spec.ts › shared page › opens',
    '[chromium] › gallery.spec.ts › shared page › menu › closes',
  ],
  [
    '[] › gallery.spec.ts › shared page › opens',
    '[] › gallery.spec.ts › shared page › menu › closes',
  ],
  ['[chromium] › gallery.spec.ts › shared page › reloads'],
  ['[chromium] › layout/focus.spec.ts › ring'],
  ['[] › layout/focus.spec.ts › ring'],
  ['[chromium] › layout/focus.spec.ts › shared page › opens'],
  ['[] › layout/focus.spec.ts › tabs', '[] › layout/focus.spec.ts › returns'],
]

test('deals neighbouring tests in turn and keeps each project’s top-level describe whole at every shard count', () => {
  for (let count = 1; count <= cards.length + 1; count++) {
    for (let number = 1; number <= count; number++) {
      const expected = []
      for (let index = number - 1; index < cards.length; index += count)
        expected.push(...cards[index])
      const shard = { number, count }
      if (expected.length) assert.deepEqual(shardTestList(suites, shard), expected)
      else assert.throws(() => shardTestList(suites, shard), /no tests/i)
    }
  }
})

test('refuses a shard when the listing is empty', () => {
  assert.throws(() => shardTestList([], { number: 1, count: 1 }), /1\/1.*no tests/i)
})

test('reports Playwright’s own diagnostic when listing fails', () => {
  const listing = spawnSync(
    process.execPath,
    ['scripts/browser-tests.mjs', '--shard=1/2', '--list'],
    {
      encoding: 'utf8',
      env: { ...process.env, PW_TEST_REPORTER: './missing-listing-reporter.mjs' },
    },
  )
  assert.equal(listing.status, 1)
  assert.match(listing.stderr, /listing failed.*missing-listing-reporter/is)
})

test('Playwright lists every browser test in exactly one of two shards', async (context) => {
  const directory = await mkdtemp(join(tmpdir(), 'ddo-browser-lists-'))
  context.after(() => rm(directory, { recursive: true, force: true }))

  async function listedTests(
    name,
    args,
    destination = { PLAYWRIGHT_JSON_OUTPUT_FILE: join(directory, name) },
  ) {
    await promisify(execFile)(
      process.execPath,
      ['scripts/browser-tests.mjs', '--list', '--reporter=json', ...args],
      { env: { ...process.env, ...destination } },
    )
    return reportTests(await readFile(join(directory, name), 'utf8'))
  }

  const [full, first, second] = await Promise.all([
    listedTests('full.json', []),
    listedTests('first.json', ['--shard=1/2']),
    listedTests('second.json', ['--shard=2/2', '--'], {
      PLAYWRIGHT_JSON_OUTPUT_FILE: undefined,
      PLAYWRIGHT_JSON_OUTPUT_DIR: directory,
      PLAYWRIGHT_JSON_OUTPUT_NAME: 'second.json',
    }),
  ])

  assert.ok(full.length)
  const missing = new Map(full.map(({ key, label }) => [key, label]))
  const problems = []
  for (const { key, label } of [...first, ...second]) {
    if (!missing.delete(key)) problems.push(`Duplicate or unlisted: ${label}`)
  }
  for (const label of missing.values()) problems.push(`Missing: ${label}`)
  assert.equal(problems.length, 0, problems.join('\n'))
})
